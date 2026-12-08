import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { localDateKey } from '../core/time.js';
import { parseWeather } from '../core/weather.js';
import { resolveWeatherCode, weatherPlaceForms, } from '../core/weather_code.js';
const ASSET_REL = join('assets', 'geo', 'weather-codes.json');
const API_ROOT = 'https://d1.weather.com.cn';
const TIMEOUT_MS = 8000;
const MAX_BYTES = 1024 * 1024;
function ancestors(start) {
    const list = [];
    let cursor = resolve(start);
    for (let depth = 0; depth < 8; depth += 1) {
        list.push(cursor);
        const parent = dirname(cursor);
        if (parent === cursor)
            break;
        cursor = parent;
    }
    return list;
}
function assetRoots() {
    const starts = [];
    try {
        starts.push(dirname(fileURLToPath(import.meta.url)));
    }
    catch {
    }
    if (typeof process.argv[1] === 'string' && process.argv[1] !== '')
        starts.push(dirname(process.argv[1]));
    const home = process.env['DSH_HOME'];
    const profile = process.env['DSH_PROFILE'];
    if (typeof home === 'string' && typeof profile === 'string') {
        starts.push(join(home, 'profiles', profile, 'node_modules', 'dsh-an-persona'));
    }
    return [...new Set(starts.flatMap(ancestors))];
}
function readIndex(roots) {
    for (const root of roots) {
        const file = join(root, ASSET_REL);
        if (!existsSync(file))
            continue;
        try {
            const parsed = JSON.parse(readFileSync(file, 'utf8'));
            if (parsed !== null && typeof parsed === 'object' && parsed.cities !== undefined)
                return parsed;
        }
        catch {
        }
    }
    return undefined;
}
function asRecord(value) {
    return typeof value === 'object' && value !== null ? value : {};
}
function textOf(value) {
    return typeof value === 'string' ? value.replace(/\s+/gu, ' ').trim() : '';
}
function numberOf(value) {
    const text = textOf(value).replace(/[℃°]/gu, '');
    if (text === '')
        return undefined;
    const number = Number(text);
    return Number.isFinite(number) ? number : undefined;
}
export function extractJsObject(text, marker) {
    const found = text.indexOf(marker);
    if (found < 0)
        return undefined;
    const start = text.indexOf('{', found);
    if (start < 0)
        return undefined;
    let depth = 0;
    let quoted = false;
    let escaped = false;
    for (let index = start; index < text.length; index += 1) {
        const char = text[index];
        if (quoted) {
            if (escaped)
                escaped = false;
            else if (char === '\\')
                escaped = true;
            else if (char === '"')
                quoted = false;
            continue;
        }
        if (char === '"') {
            quoted = true;
            continue;
        }
        if (char === '{')
            depth += 1;
        if (char !== '}')
            continue;
        depth -= 1;
        if (depth !== 0)
            continue;
        try {
            return JSON.parse(text.slice(start, index + 1));
        }
        catch {
            return undefined;
        }
    }
    return undefined;
}
function samePlace(left, right) {
    const a = weatherPlaceForms(left);
    const b = weatherPlaceForms(right);
    return a.some((name) => b.includes(name));
}
function forecastIsToday(fctime, now) {
    const match = /^(\d{4})(\d{2})(\d{2})/u.exec(fctime);
    if (match === null)
        return false;
    return `${match[1]}-${match[2]}-${match[3]}` === localDateKey(now);
}
export function parseOfficialWeatherText(currentText, forecastText, input) {
    const current = asRecord(extractJsObject(currentText, 'dataSK'));
    const forecast = asRecord(asRecord(extractJsObject(forecastText, 'cityDZ'))['weatherinfo']);
    const apiName = textOf(current['cityname']) || textOf(forecast['cityname']);
    if (apiName === '')
        return undefined;
    if (input.city !== '' && !samePlace(apiName, input.city) && !samePlace(apiName, input.district)) {
        return undefined;
    }
    const currentWeather = textOf(current['weather']);
    const currentTemp = numberOf(current['temp']);
    const currentReading = currentWeather === '' || currentTemp === undefined
        ? undefined
        : parseWeather(apiName, `${apiName} 实况 ${currentWeather} ${currentTemp}℃`);
    const forecastWeather = textOf(forecast['weather']);
    const high = numberOf(forecast['temp']);
    const low = numberOf(forecast['tempn']);
    const forecastReading = forecastIsToday(textOf(forecast['fctime']), input.now)
        && forecastWeather !== ''
        && low !== undefined
        && high !== undefined
        ? parseWeather(apiName, `${apiName} 今天 ${forecastWeather} ${low}~${high}℃`)
        : undefined;
    const reading = currentReading ?? forecastReading;
    if (reading === undefined)
        return undefined;
    const snippet = [
        `${apiName} 实况 ${currentWeather} ${currentTemp ?? '?'}℃`,
        `${apiName} 今日 ${forecastWeather} ${low ?? '?'}~${high ?? '?'}℃`,
    ].join('；');
    return {
        reading,
        districtMatched: true,
        sourceUrl: `https://www.weather.com.cn/weathern/${input.code}.shtml`,
        sourceTitle: `中国天气网 ${apiName}`,
        sourceSnippet: snippet.slice(0, 300),
    };
}
async function getText(fetchImpl, url) {
    const response = await fetchImpl(url, {
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: {
            'user-agent': 'Mozilla/5.0 (compatible; dsh-persona-weather/1)',
            referer: 'https://www.weather.com.cn/',
            accept: 'text/plain,application/javascript,*/*;q=0.8',
        },
    });
    if (!response.ok)
        throw new Error(`${response.status} ${url}`);
    const text = await response.text();
    if (text.length > MAX_BYTES)
        throw new Error('weather payload too large');
    return text;
}
export function createOfficialWeatherSource(options = {}) {
    const roots = options.root === undefined ? assetRoots() : [resolve(options.root)];
    const fetcher = options.fetchImpl ?? globalThis.fetch;
    let index;
    return {
        async read(input) {
            index ??= readIndex(roots);
            if (index === undefined)
                return undefined;
            const match = resolveWeatherCode(index, input.city, input.district);
            if (match === undefined)
                return undefined;
            const [current, forecast] = await Promise.all([
                getText(fetcher, `${API_ROOT}/sk_2d/${match.code}.html`).catch(() => ''),
                getText(fetcher, `${API_ROOT}/dingzhi/${match.code}.html`).catch(() => ''),
            ]);
            if (current === '' && forecast === '')
                return undefined;
            const hit = parseOfficialWeatherText(current, forecast, {
                city: input.city,
                district: input.district,
                code: match.code,
                now: input.now,
            });
            return hit === undefined ? undefined : { ...hit, districtMatched: match.districtMatched };
        },
    };
}
