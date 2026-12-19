const TERMS = [
    '雷阵雨', '雨夹雪', '多云', '小雨', '中雨', '大雨', '暴雨', '阵雨',
    '小雪', '中雪', '大雪', '冻雨', '冰雹', '沙尘', '浮尘', '扬沙',
    '晴', '阴', '雾', '霾', '大风',
];
const TERM_RE = new RegExp(TERMS.join('|'), 'gu');
const CONDITION_RE = new RegExp(`^(?:${TERMS.join('|')})(?:转(?:${TERMS.join('|')}))?$`, 'u');
const RANGE_RES = [
    /(-?\d{1,2})\s*[℃°]\s*[/／~～\-—至|]\s*(-?\d{1,2})\s*[℃°]/gu,
    /(-?\d{1,2})\s*[/／~～\-—至|]\s*(-?\d{1,2})\s*[℃°]/gu,
    /(-?\d{1,2})\s*[℃°]\s*[/／~～\-—至|]\s*(-?\d{1,2})/gu,
];
const SINGLE_RE = /(?<![.\d])(-?\d{1,2}(?:\.\d+)?)\s*[℃°]/gu;
const CURRENT_RE = /(?:实况|实时|当前|现在|当地)/u;
const TODAY_RE = /(?:今天|今日)/u;
const TEMPERATURE_WINDOW = 60;
function flat(value) {
    return value.replace(/\s+/gu, ' ').trim();
}
function placeForms(place) {
    const full = flat(place);
    if (full === '')
        return [];
    const short = full.replace(/(?:特别行政区|自治州|地区|市|区|县|旗)$/u, '');
    return short.length >= 2 && short !== full ? [full, short] : [full];
}
export function mentionsPlace(text, place) {
    const source = flat(text);
    return placeForms(place).some((name) => source.includes(name));
}
export function conditionOf(text) {
    const source = flat(text);
    if (source === '')
        return '';
    for (const token of source.split(/[\s·]+/u)) {
        if (CONDITION_RE.test(token))
            return token;
    }
    return '';
}
function placeIndex(source, place) {
    let best = -1;
    for (const name of placeForms(place)) {
        const at = source.indexOf(name);
        if (at >= 0 && (best < 0 || at < best))
            best = at;
    }
    return best;
}
function ranges(text) {
    const out = [];
    for (const pattern of RANGE_RES) {
        for (const match of text.matchAll(new RegExp(pattern.source, 'gu'))) {
            const left = Number(match[1]);
            const right = Number(match[2]);
            if (!Number.isFinite(left) || !Number.isFinite(right))
                continue;
            if (left < -30 || left > 45 || right < -30 || right > 45)
                continue;
            const index = match.index ?? 0;
            out.push({
                low: Math.min(left, right),
                high: Math.max(left, right),
                index,
                end: index + match[0].length,
            });
        }
    }
    return out;
}
function singles(text) {
    const out = [];
    for (const match of text.matchAll(new RegExp(SINGLE_RE.source, 'gu'))) {
        const value = Number(match[1]);
        if (!Number.isFinite(value) || value < -30 || value > 45)
            continue;
        const index = match.index ?? 0;
        out.push({ value, index, end: index + match[0].length });
    }
    return out;
}
function temperatureNear(source, termStart, termEnd, currentMode) {
    const allRanges = ranges(source);
    const afterRanges = allRanges
        .filter((row) => row.index >= termEnd && row.index <= termEnd + TEMPERATURE_WINDOW)
        .sort((left, right) => left.index - right.index);
    const pickedRange = afterRanges[0] ?? allRanges
        .filter((row) => row.end <= termStart && row.end >= termStart - 20)
        .sort((left, right) => right.end - left.end)[0];
    if (pickedRange !== undefined)
        return { low: pickedRange.low, high: pickedRange.high };
    const after = singles(source)
        .filter((row) => row.index >= termEnd && row.index <= termEnd + TEMPERATURE_WINDOW)
        .sort((left, right) => left.index - right.index);
    if (currentMode) {
        const first = after[0];
        if (first !== undefined && first.index - termEnd <= 12)
            return { current: first.value };
    }
    if (after.length >= 2 && after[1].index - after[0].index <= 25) {
        return {
            low: Math.min(after[0].value, after[1].value),
            high: Math.max(after[0].value, after[1].value),
        };
    }
    if (after[0] !== undefined)
        return { current: after[0].value };
    return {};
}
export function parseWeather(city, text) {
    const source = flat(text);
    if (flat(city) === '' || source === '')
        return undefined;
    const at = placeIndex(source, city);
    if (at < 0)
        return undefined;
    const terms = [...source.matchAll(TERM_RE)];
    if (terms.length === 0)
        return undefined;
    const currentAt = source.search(CURRENT_RE);
    const todayAt = source.search(TODAY_RE);
    const markerNearPlace = (index) => index >= 0 && Math.abs(index - at) <= 100;
    const anchor = markerNearPlace(currentAt)
        ? currentAt
        : markerNearPlace(todayAt)
            ? todayAt
            : at;
    let picked = terms[0];
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const term of terms) {
        const index = term.index ?? 0;
        const distance = index >= anchor
            ? index - anchor
            : (anchor - index) + 80;
        if (distance < bestDistance) {
            bestDistance = distance;
            picked = term;
        }
    }
    const termStart = picked.index ?? 0;
    const termEnd = termStart + picked[0].length;
    const before = source.slice(Math.max(0, termStart - 4), termStart);
    const after = source.slice(termEnd, termEnd + 4);
    const previous = /(?:转|到)$/u.exec(before);
    const next = /^[转到]([^，。；,;]{1,4})/u.exec(after);
    let condition = picked[0];
    if (previous === null && next !== null) {
        const tail = [...next[1].matchAll(TERM_RE)][0]?.[0];
        if (tail !== undefined)
            condition = `${picked[0]}转${tail}`;
    }
    else if (previous !== null) {
        const head = [...source.slice(Math.max(0, termStart - 8), termStart).matchAll(TERM_RE)].pop()?.[0];
        if (head !== undefined)
            condition = `${head}转${picked[0]}`;
    }
    const temperatureReading = temperatureNear(source, termStart, termEnd, currentAt >= 0 && currentAt <= termStart && termStart - currentAt <= 80);
    return { condition, ...temperatureReading };
}
function temperatureText(value) {
    const rounded = Math.round(value * 10) / 10;
    return String(rounded).replace(/\.0$/u, '');
}
export function formatWeather(city, reading, district = '') {
    if (reading === undefined)
        return undefined;
    const place = flat(city);
    if (place === '')
        return undefined;
    const area = flat(district);
    const label = area === '' || area === place ? place : `${place} · ${area}`;
    const range = reading.low === undefined || reading.high === undefined
        ? reading.current === undefined ? '' : ` ${temperatureText(reading.current)}℃`
        : ` ${temperatureText(reading.low)}~${temperatureText(reading.high)}℃`;
    return `${label} ${reading.condition}${range}`;
}
