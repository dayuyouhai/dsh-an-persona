import { EVENTS } from '../core/events.js';
import { localDateKey } from '../core/time.js';
import { cityCoordinates } from '../core/china_cities.js';
import { skyLine, skyOf } from '../core/sky.js';
import { formatWeather, mentionsPlace, parseWeather } from '../core/weather.js';
export { createOfficialWeatherSource } from './weather_official.js';
const OFFICIAL_HOSTS = ['weather.com.cn', 'cma.cn', 'nmc.cn'];
const BACKOFF_MINUTES = 10;
const MAX_BACKOFF_MINUTES = 120;
const CURRENT_RE = /(?:实况|实时|当前|现在|当地)/u;
const TODAY_RE = /(?:今天|今日)/u;
const RECENT_MS = 48 * 60 * 60_000;
function isOfficial(hit) {
    try {
        const host = new URL(typeof hit === 'string' ? hit : hit.url).host;
        return OFFICIAL_HOSTS.some((suffix) => host === suffix || host.endsWith(`.${suffix}`));
    }
    catch {
        return false;
    }
}
function candidateText(hit) {
    return [hit.title, hit.snippet ?? ''].filter((part) => part.trim() !== '').join(' ');
}
function placeFor(text, city, district) {
    if (district !== '' && mentionsPlace(text, district))
        return { place: district, usedDistrict: true };
    if (mentionsPlace(text, city))
        return { place: city, usedDistrict: false };
    return undefined;
}
function isRecent(publishedAt, now) {
    if (publishedAt === undefined)
        return false;
    const at = Date.parse(publishedAt);
    return Number.isFinite(at) && Math.abs(now - at) <= RECENT_MS;
}
function hitScore(hit, city, district, now) {
    const text = candidateText(hit);
    let score = 0;
    if (district !== '' && mentionsPlace(text, district))
        score += 50;
    if (district !== '' && mentionsPlace(hit.title, district))
        score += 15;
    if (mentionsPlace(text, city) || mentionsPlace(hit.title, city))
        score += 20;
    if (CURRENT_RE.test(text))
        score += 35;
    if (TODAY_RE.test(text))
        score += 10;
    if (isOfficial(hit))
        score += 25;
    if (isRecent(hit.publishedAt, now))
        score += 15;
    return score;
}
function temperatureBand(reading) {
    if (reading.low !== undefined && reading.high !== undefined) {
        return { low: reading.low, high: reading.high };
    }
    if (reading.current !== undefined) {
        return { low: reading.current - 2, high: reading.current + 2 };
    }
    return undefined;
}
function sameBand(left, right) {
    const leftCenter = (left.low + left.high) / 2;
    const rightCenter = (right.low + right.high) / 2;
    return Math.abs(leftCenter - rightCenter) <= 7;
}
function bestCandidate(candidates) {
    let best;
    for (const candidate of candidates) {
        if (best === undefined || candidate.score > best.score)
            best = candidate;
    }
    return best;
}
function consensusCandidate(candidates) {
    if (candidates.length === 0)
        return undefined;
    const groups = [];
    for (const candidate of candidates) {
        const band = temperatureBand(candidate.reading);
        if (band === undefined) {
            groups.push([candidate]);
            continue;
        }
        const group = groups.find((rows) => {
            const first = temperatureBand(rows[0].reading);
            return first !== undefined && sameBand(band, first);
        });
        if (group === undefined)
            groups.push([candidate]);
        else
            group.push(candidate);
    }
    let bestGroup;
    let bestScore = Number.NEGATIVE_INFINITY;
    for (const group of groups) {
        const score = group.reduce((sum, row) => sum + row.score, 0);
        if (score > bestScore || (score === bestScore && group.length > (bestGroup?.length ?? 0))) {
            bestScore = score;
            bestGroup = group;
        }
    }
    return bestCandidate(bestGroup ?? candidates);
}
function readFromHits(hits, content, city, district, now) {
    const candidates = [];
    for (const hit of hits) {
        const text = candidateText(hit);
        const place = placeFor(text, city, district);
        if (place === undefined)
            continue;
        const reading = parseWeather(place.place, text);
        if (reading === undefined)
            continue;
        candidates.push({
            reading,
            source: hit,
            usedDistrict: place.usedDistrict,
            score: hitScore(hit, city, district, now),
        });
    }
    const picked = consensusCandidate(candidates);
    if (picked !== undefined) {
        return { reading: picked.reading, source: picked.source, usedDistrict: picked.usedDistrict };
    }
    if (content !== undefined && content !== '') {
        const place = placeFor(content, city, district);
        if (place !== undefined) {
            const reading = parseWeather(place.place, content);
            if (reading !== undefined)
                return { reading, usedDistrict: place.usedDistrict };
        }
    }
    return undefined;
}
export function createWeatherService(deps) {
    const now = deps.now ?? (() => Date.now());
    const official = deps.official;
    const search = deps.search;
    const fallbackSearch = deps.fallbackSearch;
    const strictSource = deps.strictSource === true || deps.fallbackSearch !== undefined;
    let nextDue = 0;
    let lastSignature = '';
    let inFlight;
    let failures = 0;
    let lastError;
    const signatureOf = (settings) => [settings.enabled ? '1' : '0', settings.mode, settings.city, settings.district ?? '', String(settings.refreshMinutes)].join('|');
    const currentEntry = () => deps.store.get(localDateKey(now()));
    const cacheState = (settings) => {
        if (!settings.enabled || settings.city === '')
            return { state: 'missing' };
        const entry = currentEntry();
        if (entry === undefined)
            return { state: 'missing' };
        if (entry.city !== settings.city)
            return { state: 'location' };
        if (entry.district !== (settings.district ?? '').trim())
            return { state: 'location' };
        if (strictSource && (entry.sourceUrl === undefined || !isOfficial(entry.sourceUrl)))
            return { state: 'source' };
        const fetchedAt = Date.parse(entry.fetchedAt);
        if (!Number.isFinite(fetchedAt))
            return { state: 'expired' };
        if (now() - fetchedAt > settings.refreshMinutes * 60_000)
            return { state: 'expired' };
        return { entry, state: 'fresh' };
    };
    const peek = () => {
        const settings = deps.settings.current();
        return cacheState(settings).entry?.text ?? '';
    };
    const schedule = (settings) => {
        const minutes = failures === 0
            ? settings.refreshMinutes
            : Math.min(MAX_BACKOFF_MINUTES, BACKOFF_MINUTES * 2 ** Math.max(0, failures - 1));
        nextDue = now() + minutes * 60_000;
    };
    const refresh = async (settings, date) => {
        if (inFlight !== undefined)
            return inFlight;
        const run = async () => {
            try {
                const district = (settings.district ?? '').trim();
                const place = district === '' ? settings.city : `${settings.city} ${district}`;
                const query = `${place} 今天天气 实况 中国天气网`;
                let match;
                let searchProblem;
                if (official !== undefined) {
                    const hit = await official.read({ city: settings.city, district, now: now() });
                    if (hit !== undefined) {
                        match = {
                            reading: hit.reading,
                            usedDistrict: hit.districtMatched,
                            source: {
                                title: hit.sourceTitle,
                                url: hit.sourceUrl,
                                snippet: hit.sourceSnippet,
                            },
                        };
                    }
                }
                if (match === undefined && search !== undefined) {
                    const outcome = await search(query);
                    if (outcome.ok === true) {
                        match = readFromHits(outcome.hits, outcome.content, settings.city, district, now());
                    }
                    else {
                        searchProblem = `${outcome.code}: ${outcome.message}`;
                    }
                }
                if (match !== undefined
                    && strictSource
                    && (match.source === undefined || !isOfficial(match.source))) {
                    match = undefined;
                }
                if (match === undefined && strictSource && fallbackSearch !== undefined) {
                    const fallback = await fallbackSearch(query);
                    if (fallback.ok === true) {
                        match = readFromHits(fallback.hits, fallback.content, settings.city, district, now());
                    }
                }
                if (match !== undefined
                    && strictSource
                    && (match.source === undefined || !isOfficial(match.source))) {
                    match = undefined;
                }
                if (match === undefined)
                    throw new Error(searchProblem ?? 'weather-unavailable');
                const text = formatWeather(settings.city, match.reading, match.usedDistrict ? district : '');
                if (text === undefined)
                    throw new Error('weather-unrecognized');
                const fetchedAt = new Date(now()).toISOString();
                deps.store.put({
                    date,
                    city: settings.city,
                    district,
                    text,
                    fetchedAt,
                    ...(match.source === undefined ? {} : {
                        sourceUrl: match.source.url,
                        sourceTitle: match.source.title,
                        ...(match.source.snippet === undefined ? {} : { sourceSnippet: match.source.snippet }),
                    }),
                });
                failures = 0;
                lastError = undefined;
                schedule(settings);
            }
            catch (error) {
                failures += 1;
                lastError = error instanceof Error ? error.message : String(error);
                schedule(settings);
                deps.onProblem?.(`weather:${lastError}`);
            }
        };
        const promise = run().finally(() => {
            inFlight = undefined;
        });
        inFlight = promise;
        return promise;
    };
    const refreshIfDue = () => {
        const settings = deps.settings.current();
        const signature = signatureOf(settings);
        if (signature !== lastSignature) {
            lastSignature = signature;
            nextDue = 0;
            failures = 0;
        }
        if (!settings.enabled || settings.city === '' || inFlight !== undefined || now() < nextDue)
            return;
        void refresh(settings, localDateKey(now()));
    };
    const refreshNow = async () => {
        const settings = deps.settings.current();
        if (!settings.enabled || settings.city === '')
            return;
        lastSignature = signatureOf(settings);
        nextDue = 0;
        failures = 0;
        if (inFlight !== undefined)
            await inFlight;
        await refresh(deps.settings.current(), localDateKey(now()));
    };
    const sky = () => {
        const settings = deps.settings.current();
        if (!settings.enabled || settings.city === '')
            return '';
        const point = cityCoordinates(settings.city);
        if (point === undefined)
            return '';
        return skyLine(now(), point.lat, point.lon);
    };
    const off = deps.bus.on(EVENTS.loopTicked, () => refreshIfDue());
    deps.ctx.effect?.(() => off, 'dsh-an-persona: weather');
    return {
        peek,
        forDate(date) {
            const entry = deps.store.get(date);
            if (entry === undefined)
                return undefined;
            if (date !== localDateKey(now()))
                return entry.text;
            return cacheState(deps.settings.current()).entry?.text;
        },
        refreshIfDue,
        refreshNow,
        sky,
        status() {
            const settings = deps.settings.current();
            const current = cacheState(settings);
            const entry = current.entry;
            const point = settings.enabled && settings.city !== '' ? cityCoordinates(settings.city) : undefined;
            const day = point === undefined ? undefined : skyOf(now(), point.lat, point.lon);
            const ephem = point === undefined || day === undefined
                ? undefined
                : {
                    ...(day.sunrise === undefined ? {} : { sunrise: day.sunrise }),
                    ...(day.sunset === undefined ? {} : { sunset: day.sunset }),
                    ...(day.moonrise === undefined ? {} : { moonrise: day.moonrise }),
                    ...(day.moonset === undefined ? {} : { moonset: day.moonset }),
                    moonPhase: day.phaseFraction,
                    moonIllum: Math.round(day.illumination) / 100,
                };
            return {
                enabled: settings.enabled,
                mode: settings.mode,
                city: settings.city,
                district: settings.district ?? '',
                text: entry?.text ?? '',
                cacheState: current.state,
                sky: sky(),
                ...(ephem === undefined || point === undefined ? {} : { ephem, latitude: point.lat }),
                ...(entry === undefined ? {} : { fetchedAt: entry.fetchedAt }),
                ...(entry?.sourceUrl === undefined ? {} : { sourceUrl: entry.sourceUrl }),
                ...(entry?.sourceTitle === undefined ? {} : { sourceTitle: entry.sourceTitle }),
                ...(entry?.sourceSnippet === undefined ? {} : { sourceSnippet: entry.sourceSnippet }),
                ...(lastError === undefined ? {} : { error: lastError }),
            };
        },
    };
}
