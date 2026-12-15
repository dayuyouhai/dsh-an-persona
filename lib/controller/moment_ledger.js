import { LEDGER_KEYS } from '../memory/db/ledger.js';
function readMoment(ledger) {
    return ledger.read(LEDGER_KEYS.moment) ?? {};
}
function readLegacyLastShareAt(ledger) {
    const old = ledger.read(LEDGER_KEYS.share);
    const at = old?.lastShareAt;
    return typeof at === 'string' && at !== '' ? at : undefined;
}
function markOf(value) {
    if (typeof value === 'string')
        return value === '' ? undefined : { at: value, times: 1 };
    if (value === undefined)
        return undefined;
    const at = typeof value.at === 'string' ? value.at : '';
    if (at === '')
        return undefined;
    const times = Number.isFinite(value.times) && value.times > 0 ? Math.round(value.times) : 1;
    return { at, times };
}
export function createMomentLedger(ledger) {
    return {
        lastSpokeAt() {
            const current = readMoment(ledger).lastSpokeAt;
            if (typeof current === 'string' && current !== '')
                return current;
            return readLegacyLastShareAt(ledger);
        },
        saidOf(id) {
            if (id === '')
                return undefined;
            return markOf(readMoment(ledger).said?.[id]);
        },
        recentSaid(limit) {
            if (limit <= 0)
                return [];
            const said = readMoment(ledger).said ?? {};
            const rows = [];
            for (const [id, value] of Object.entries(said)) {
                const mark = markOf(value);
                if (mark !== undefined)
                    rows.push({ id, at: mark.at });
            }
            rows.sort((left, right) => right.at.localeCompare(left.at));
            return rows.slice(0, limit).map((row) => row.id);
        },
        recordSpoke(at, source) {
            ledger.update(LEDGER_KEYS.moment, (current) => {
                const base = {
                    ...(current ?? {}),
                    lastSpokeAt: at,
                };
                if (source === undefined || source === '')
                    return base;
                const previous = markOf(base.said?.[source]);
                return {
                    ...base,
                    said: {
                        ...(base.said ?? {}),
                        [source]: { at, times: (previous?.times ?? 0) + 1 },
                    },
                };
            });
        },
    };
}
