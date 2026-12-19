import { cleanActivityText } from './life.js';
import { compactLifeText } from './life_state.js';
import { localDateKey } from './time.js';
import { actionKindOf } from './world_routines.js';
export { ROUTINES, actionKindOf, routineFor } from './world_routines.js';
export const ZONES = ['mountain', 'study', 'home', 'work', 'play', 'beach'];
export const ZONE_META = {
    mountain: { name: '北坡松林', area: '山野' },
    study: { name: '书屋', area: '学习区' },
    home: { name: '小屋', area: '生活区' },
    work: { name: '工坊', area: '工作区' },
    play: { name: '草坡', area: '游玩区' },
    beach: { name: '海边', area: '沿海' },
};
function zoneByName(name) {
    return ZONES.find((zone) => ZONE_META[zone].name === name);
}
export function emptyWorldState() {
    return { attempts: 0, clues: [], prev: [], news: [], newsTried: 0 };
}
export function seasonOf(now) {
    const month = new Date(now).getMonth() + 1;
    if (month >= 3 && month <= 5)
        return 'spring';
    if (month >= 6 && month <= 8)
        return 'summer';
    if (month >= 9 && month <= 11)
        return 'autumn';
    return 'winter';
}
export function dayPhaseOf(now) {
    const hour = new Date(now).getHours();
    if (hour >= 5 && hour < 9)
        return 'dawn';
    if (hour >= 9 && hour < 12)
        return 'morning';
    if (hour >= 12 && hour < 17)
        return 'afternoon';
    if (hour >= 17 && hour < 20)
        return 'dusk';
    return 'night';
}
export function weatherKindOf(text) {
    const raw = typeof text === 'string' ? text : '';
    if (raw === '')
        return null;
    if (/雪/u.test(raw))
        return 'snow';
    if (/雨/u.test(raw))
        return 'rain';
    if (/雾|霾/u.test(raw))
        return 'fog';
    if (/大风|强风|阵风|台风|沙尘|浮尘|风/u.test(raw))
        return 'wind';
    if (/阴|多云|云/u.test(raw))
        return 'cloudy';
    if (/晴/u.test(raw))
        return 'clear';
    return null;
}
export function condOf(text) {
    const raw = typeof text === 'string' ? text : '';
    const match = raw.match(/[\u4e00-\u9fa5]{1,6}(?:转[\u4e00-\u9fa5]{1,4})?/);
    if (match !== null) {
        const head = match[0];
        const cut = head.search(/[阴晴雨雪雾霾风]/u);
        if (cut > 0)
            return head.slice(cut).slice(0, 6);
        return head.slice(0, 6);
    }
    return '';
}
export function tempOf(text) {
    const raw = typeof text === 'string' ? text : '';
    const match = raw.match(/(-?\d+)\s*[~～-]\s*(-?\d+)\s*℃/u);
    return match === null ? '' : `${match[1]}~${match[2]}℃`;
}
export const TASTE_HALF_LIFE_DAYS = 7;
export const TASTE_THRESHOLD = 1.5;
export const TASTE_WINDOW_DAYS = 60;
export const EMPTY_TASTE = { zones: [], actions: [], kinds: [], topics: [] };
export function tasteScore(ageDays) {
    const days = Math.max(0, ageDays);
    return 0.5 ** (days / TASTE_HALF_LIFE_DAYS);
}
export function tasteOf(input) {
    const zoneScores = new Map();
    const actionScores = new Map();
    const seenDays = new Set();
    const cutoff = input.now - TASTE_WINDOW_DAYS * 86_400_000;
    for (const step of input.steps) {
        if (step.kind !== 'world' || step.action !== 'go')
            continue;
        const at = Date.parse(step.at);
        if (!Number.isFinite(at) || at < cutoff)
            continue;
        const ageDays = (input.now - at) / 86_400_000;
        const score = tasteScore(ageDays);
        const zone = step.place === undefined ? undefined : zoneByName(step.place);
        if (zone !== undefined) {
            const dayKey = `${localDateKey(at)}|${zone}`;
            if (!seenDays.has(dayKey)) {
                seenDays.add(dayKey);
                const cur = zoneScores.get(zone) ?? { score: 0, last: 0 };
                zoneScores.set(zone, { score: cur.score + score, last: Math.max(cur.last, at) });
            }
        }
        const doing = (step.activity ?? '').trim();
        if (doing !== '') {
            const key = doing.slice(0, 16);
            const cur = actionScores.get(key) ?? { score: 0, last: 0 };
            actionScores.set(key, { score: cur.score + score, last: Math.max(cur.last, at) });
        }
    }
    const zones = [...zoneScores.entries()]
        .filter(([, value]) => value.score >= TASTE_THRESHOLD)
        .sort((a, b) => b[1].score - a[1].score || b[1].last - a[1].last)
        .slice(0, 3)
        .map(([zone]) => ({ zone, name: ZONE_META[zone].name }));
    const actions = [...actionScores.entries()]
        .filter(([, value]) => value.score >= TASTE_THRESHOLD)
        .sort((a, b) => b[1].score - a[1].score || b[1].last - a[1].last)
        .slice(0, 5)
        .map(([doing]) => doing);
    const kinds = [...new Set(actions.map((doing) => actionKindOf(doing)).filter((kind) => kind !== undefined))];
    const topics = input.topics
        .filter((topic) => topic.status !== 'closed' && topic.label.trim() !== '')
        .slice()
        .sort((a, b) => (Date.parse(b.createdAt ?? '') || 0) - (Date.parse(a.createdAt ?? '') || 0))
        .slice(0, 3)
        .map((topic) => topic.label.trim().slice(0, 16));
    const taste = { zones, actions, kinds, topics };
    if (zones.length === 0 && actions.length === 0 && topics.length === 0 && input.disposition !== undefined) {
        const words = [];
        if (input.disposition.curiosity >= 0.5)
            words.push('对新鲜事好奇');
        if (input.disposition.initiative >= 0.5)
            words.push('想到哪就走到哪');
        if (input.disposition.warmth < 0.5)
            words.push('喜欢安静待着');
        if (words.length > 0)
            taste.hint = words.join('、');
    }
    return taste;
}
export function climateOf(lat) {
    if (typeof lat !== 'number' || !Number.isFinite(lat))
        return 'subtropical';
    const abs = Math.abs(lat);
    if (abs < 23.5)
        return 'tropical';
    if (abs < 35)
        return 'subtropical';
    if (abs < 50)
        return 'temperate';
    return 'boreal';
}
export function hmHours(hm) {
    if (typeof hm !== 'string')
        return undefined;
    const match = hm.trim().match(/^(\d{1,2}):(\d{2})$/u);
    if (match === null)
        return undefined;
    return Number(match[1]) + Number(match[2]) / 60;
}
export function islandSlotOf(now) {
    const hour = new Date(now).getHours();
    const suffix = hour < 12 ? 'am' : hour < 18 ? 'pm' : 'eve';
    return `${localDateKey(now)}:${suffix}`;
}
export function islandDue(settings, world, now) {
    if (!settings.enabled || settings.worldEnabled === false)
        return false;
    if (new Date(now).getHours() < 5)
        return false;
    const today = localDateKey(now);
    if (world.day === today)
        return false;
    if (world.triedSlot !== islandSlotOf(now))
        return true;
    const last = world.lastAttemptAt === undefined ? Number.NaN : Date.parse(world.lastAttemptAt);
    return world.attempts < 3 && (!Number.isFinite(last) || now - last >= 10 * 60_000);
}
export const NEWS_QUERIES = ['今天 要闻', '近日 自然 科技 新鲜事'];
export function worldNewsFromHits(hits) {
    const out = [];
    const seen = new Set();
    for (const hit of hits) {
        const url = (hit.url ?? '').trim();
        if (!/^https?:\/\//iu.test(url))
            continue;
        const title = (hit.title ?? '').replace(/\s+/gu, ' ').trim().slice(0, 60);
        if (title === '')
            continue;
        let source = '';
        try {
            source = new URL(url).host;
        }
        catch {
            continue;
        }
        const key = `${title}|${url}`;
        if (seen.has(key))
            continue;
        seen.add(key);
        out.push({
            title,
            source,
            url,
            ...(typeof hit.publishedAt === 'string' && hit.publishedAt.trim() !== '' ? { publishedAt: hit.publishedAt.trim() } : {}),
        });
        if (out.length >= 4)
            break;
    }
    return out;
}
function clipText(value, max) {
    if (typeof value !== 'string')
        return undefined;
    const flat = value.replace(/\s+/gu, ' ').trim();
    if (flat === '')
        return undefined;
    return flat.slice(0, max);
}
export function normalizeIslandOutput(raw, news, newsDay, today) {
    const record = typeof raw === 'object' && raw !== null ? raw : {};
    const list = Array.isArray(record['clues']) ? record['clues'] : [];
    if (list.length !== ZONES.length)
        return { error: `clues 需要 ${ZONES.length} 条` };
    const used = new Set();
    const clues = [];
    for (let i = 0; i < list.length; i += 1) {
        const item = typeof list[i] === 'object' && list[i] !== null ? list[i] : {};
        const zone = String(item['zone'] ?? '');
        if (!ZONES.includes(zone) || used.has(zone))
            return { error: `clue ${i + 1} 区域不合法或重复` };
        used.add(zone);
        const icon = clipText(item['icon'], 4);
        const label = clipText(item['label'], 6);
        const title = clipText(item['title'], 18);
        const text = clipText(item['text'], 60);
        if (icon === undefined || label === undefined || title === undefined || text === undefined) {
            return { error: `clue ${i + 1} 缺字段` };
        }
        const newsIndex = typeof item['news'] === 'number' ? Math.floor(item['news']) : 0;
        const newsOk = newsDay === today && newsIndex >= 1 && newsIndex <= news.length;
        const attached = newsOk ? news[newsIndex - 1] : undefined;
        clues.push({
            id: `c${i + 1}`,
            zone,
            icon,
            label,
            title,
            text,
            ...(attached === undefined ? {} : { news: attached }),
        });
    }
    return { clues };
}
export function resolveWorldGo(raw, world, _at) {
    const record = typeof raw === 'object' && raw !== null ? raw : {};
    const go = typeof record['go'] === 'string' ? record['go'].trim() : '';
    if (go === '')
        return undefined;
    const clues = world?.clues ?? [];
    let zone;
    let clueId;
    if (ZONES.includes(go)) {
        zone = go;
        clueId = clues.find((clue) => clue.zone === zone)?.id;
    }
    else {
        const clue = clues.find((item) => item.id === go);
        if (clue === undefined)
            return undefined;
        zone = clue.zone;
        clueId = clue.id;
    }
    const doing = typeof record['doing'] === 'string' ? cleanActivityText(record['doing'], 20) : undefined;
    return {
        zone,
        zoneName: ZONE_META[zone].name,
        ...(clueId === undefined ? {} : { clueId }),
        ...(doing === undefined ? {} : { doing }),
    };
}
const ZONE_KEYWORDS = [
    { zone: 'home', pattern: /生活区|家|回来|小屋|屋子/u },
    { zone: 'study', pattern: /书屋|书房|书桌|书架|图书馆|笔记/u },
    { zone: 'work', pattern: /工坊|图纸|模型|代码|工具/u },
    { zone: 'beach', pattern: /海边|沙滩|礁|潮|灯塔|浪/u },
    { zone: 'mountain', pattern: /北坡|松林|松果|巡山|山/u },
    { zone: 'play', pattern: /草坡|秋千|风筝|草地|露水/u },
];
export function zoneOfState(view) {
    const scene = view?.scene;
    if (scene === undefined)
        return undefined;
    const flat = compactLifeText(scene.text);
    if (flat === '')
        return undefined;
    if (flat.startsWith('在')) {
        const rest = flat.slice(1);
        const exact = zoneByName(rest);
        if (exact !== undefined)
            return exact;
    }
    for (const item of ZONE_KEYWORDS) {
        if (item.pattern.test(flat))
            return item.zone;
    }
    return undefined;
}
export { islandWalkOf, islandBoardOf, worldEnvOf, worldViewOf, } from './world_view.js';
