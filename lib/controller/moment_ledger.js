import { LEDGER_KEYS } from '../memory/db/ledger.js';
function readMoment(ledger) {
    return ledger.read(LEDGER_KEYS.moment) ?? {};
}
function readLegacyLastShareAt(ledger) {
    const old = ledger.read(LEDGER_KEYS.share);
    const at = old?.lastShareAt;
    return typeof at === 'string' && at !== '' ? at : undefined;
}
export function createMomentLedger(ledger) {
    return {
        lastSpokeAt() {
            const current = readMoment(ledger).lastSpokeAt;
            if (typeof current === 'string' && current !== '')
                return current;
            return readLegacyLastShareAt(ledger);
        },
        saidAt(id) {
            if (id === '')
                return undefined;
            const said = readMoment(ledger).said;
            const at = said?.[id];
            return typeof at === 'string' && at !== '' ? at : undefined;
        },
        recordSpoke(at, source) {
            ledger.update(LEDGER_KEYS.moment, (current) => {
                const base = {
                    ...(current ?? {}),
                    lastSpokeAt: at,
                };
                if (source === undefined || source === '')
                    return base;
                return {
                    ...base,
                    said: {
                        ...(base.said ?? {}),
                        [source]: at,
                    },
                };
            });
        },
    };
}
