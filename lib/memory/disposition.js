import { DEFAULT_PERIPHERAL } from './persona_state.js';
export const DISPOSITION_KEYS = ['initiative', 'warmth', 'curiosity'];
const SCORE_KEY = (key) => `disposition.${key}`;
const WHY_KEY = 'disposition.why';
const ALPHA = 0.2;
const DECAY = 0.05;
const MAX_STEP = 0.06;
const WRITE_EPSILON = 0.01;
const clamp01 = (value) => Math.min(1, Math.max(0, value));
const round2 = (value) => Math.round(value * 100) / 100;
export function bandOf(value) {
    if (value < 0.35)
        return 'low';
    if (value > 0.65)
        return 'high';
    return 'mid';
}
const WARM_HOLD = 0.7;
const WARM_SOFT = 0.5;
const ASK_MAX = 3;
export function dispositionEffect(disposition) {
    return {
        warmth: disposition.warmth >= WARM_HOLD ? 'hold' : disposition.warmth >= WARM_SOFT ? 'soft' : 'plain',
        askMax: Math.max(0, Math.min(ASK_MAX, Math.round(disposition.curiosity * ASK_MAX))),
        lookupRounds: bandOf(disposition.curiosity) === 'high' ? 4 : 3,
        initiativeFactor: Math.min(1.5, Math.max(0.5, 0.5 + disposition.initiative)),
    };
}
export function normalizeScore(input) {
    if (typeof input !== 'object' || input === null)
        return undefined;
    const row = input;
    const why = typeof row['why'] === 'string' ? row['why'].trim() : '';
    if (why === '')
        return undefined;
    const read = (key) => {
        const value = row[key];
        if (typeof value !== 'number' || !Number.isFinite(value))
            return undefined;
        return round2(clamp01(value));
    };
    const initiative = read('initiative');
    const warmth = read('warmth');
    const curiosity = read('curiosity');
    if (initiative === undefined || warmth === undefined || curiosity === undefined)
        return undefined;
    return { initiative, warmth, curiosity, why };
}
export function nextDisposition(current, score, defaults = DEFAULT_PERIPHERAL) {
    const next = { ...current };
    for (const key of DISPOSITION_KEYS) {
        const ema = current[key] + (score[key] - current[key]) * ALPHA;
        const decayed = ema + (defaults[key] - ema) * DECAY;
        const delta = Math.max(-MAX_STEP, Math.min(MAX_STEP, decayed - current[key]));
        next[key] = round2(clamp01(current[key] + delta));
    }
    return next;
}
export function readDisposition(current) {
    const read = (key) => {
        const raw = current[SCORE_KEY(key)]?.value;
        const value = typeof raw === 'string' ? Number.parseFloat(raw) : Number.NaN;
        return Number.isFinite(value) ? clamp01(value) : DEFAULT_PERIPHERAL[key];
    };
    const whyRecord = current[WHY_KEY];
    return {
        initiative: read('initiative'),
        warmth: read('warmth'),
        curiosity: read('curiosity'),
        why: typeof whyRecord?.value === 'string' ? whyRecord.value : '',
        at: typeof whyRecord?.at === 'string' ? whyRecord.at : '',
    };
}
export function writeDisposition(log, previous, next, why, basedOn) {
    const maxDelta = Math.max(...DISPOSITION_KEYS.map((key) => Math.abs(next[key] - previous[key])));
    if (maxDelta < WRITE_EPSILON)
        return false;
    for (const key of DISPOSITION_KEYS) {
        log.put({ key: SCORE_KEY(key), value: next[key].toFixed(2), confidence: 0.6, basedOn });
    }
    log.put({ key: WHY_KEY, value: why.slice(0, 200), confidence: 0.6, basedOn });
    return true;
}
