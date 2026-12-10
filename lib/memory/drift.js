export const DRIFT_DEFAULTS = { enabled: true, maxGrowth: 6 };
export const MAX_GROWTH_SETTING = 12;
export function clampMaxGrowth(value) {
    return typeof value === 'number' && Number.isFinite(value)
        ? Math.min(MAX_GROWTH_SETTING, Math.max(1, Math.round(value)))
        : DRIFT_DEFAULTS.maxGrowth;
}
export function readDriftSettings(settings) {
    const raw = settings.read('drift');
    if (raw === undefined || typeof raw !== 'object')
        return { ...DRIFT_DEFAULTS };
    return { enabled: raw['enabled'] !== false, maxGrowth: clampMaxGrowth(raw['maxGrowth']) };
}
export const MAX_OBSERVE = 3;
export const MAX_OBSERVE_TEXT = 24;
const MAX_REJECTED = 20;
const MAX_REFS = 5;
const MAX_TEXT = 40;
export function mergeObservation(list, input, now = new Date().toISOString()) {
    const text = input.text.trim();
    const why = input.why.trim().slice(0, MAX_TEXT);
    if (text === '' || text.length > MAX_OBSERVE_TEXT || why === '') {
        return { list, added: false };
    }
    const refs = (input.refs ?? []).filter((ref) => ref !== '').slice(-MAX_REFS);
    const existing = list.find((item) => item.text === text);
    if (existing !== undefined) {
        if (existing.status === 'rejected')
            return { list, added: false };
        return {
            list: list.map((item) => item === existing
                ? { ...item, lastAt: now, why, refs: mergeRefs(item.refs, refs) }
                : item),
            added: false,
        };
    }
    const next = [
        ...list,
        { text, why, firstAt: now, lastAt: now, refs, status: 'observing' },
    ];
    return { list: capObservations(next), added: true };
}
function mergeRefs(left, right) {
    return [...left, ...right]
        .filter((ref, index, all) => ref !== '' && all.indexOf(ref) === index)
        .slice(-MAX_REFS);
}
function capObservations(list) {
    const observing = list.filter((item) => item.status === 'observing');
    if (observing.length > MAX_OBSERVE) {
        const doomed = [...observing].sort((left, right) => left.firstAt.localeCompare(right.firstAt))[0];
        if (doomed !== undefined)
            return list.filter((item) => item !== doomed);
    }
    const rejected = list.filter((item) => item.status === 'rejected');
    if (rejected.length > MAX_REJECTED) {
        const doomed = [...rejected].sort((left, right) => (left.decidedAt ?? '').localeCompare(right.decidedAt ?? ''))[0];
        if (doomed !== undefined)
            return list.filter((item) => item !== doomed);
    }
    return list;
}
export function findObservation(list, text) {
    const target = text.trim();
    return list.find((item) => item.text === target && item.status === 'observing');
}
export function takeObservation(list, text) {
    const observation = findObservation(list, text);
    if (observation === undefined)
        return { list };
    return { observation, list: list.filter((item) => item !== observation) };
}
export function rejectObservation(list, text, now = new Date().toISOString()) {
    const target = findObservation(list, text);
    if (target === undefined)
        return { list, rejected: false };
    return {
        list: list.map((item) => item === target ? { ...item, status: 'rejected', decidedAt: now } : item),
        rejected: true,
    };
}
export function observationViews(list) {
    return list
        .filter((item) => item.status === 'observing')
        .sort((left, right) => right.firstAt.localeCompare(left.firstAt))
        .map((item) => ({ text: item.text, why: item.why, firstAt: item.firstAt, refs: item.refs }));
}
export function driftReport(input) {
    if (!input.enabled)
        return '人格成长已停用：不再长出新的一面；已经长出来的保留。';
    if (!input.advanced)
        return '没有可整理的轮次（水位没动）——先说两句再试。';
    const observing = input.observations.filter((item) => item.status === 'observing');
    const head = input.observed ? '这一轮长出了新的观察态。' : '整理跑完了，没有新的观察态。';
    if (observing.length === 0)
        return `${head}\n观察态是空的。`;
    return [
        head,
        `观察态（${observing.length}/${MAX_OBSERVE}，等你保留）：`,
        ...observing.map((item) => `- ${item.text}（${item.why}）`),
    ].join('\n');
}
