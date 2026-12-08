export const LIFE_QUEUE_LIMIT = 6;
export function emptyLifeState(day) {
    return {
        day,
        queue: [],
        recentSeeds: [],
        sinceQueue: 0,
        circuit: { failures: 0 },
        counts: { runs: 0, idle: 0, searches: 0, keeps: 0, shifts: 0 },
    };
}
export function cleanActivityText(raw, max = 40) {
    const flat = raw.replace(/\s+/gu, ' ').trim();
    if (flat === '')
        return undefined;
    if (/(?<!其)他|你/u.test(flat))
        return undefined;
    return flat.length <= max ? flat : flat.slice(0, max);
}
