import { LEDGER_KEYS } from '../memory/db/ledger.js';
export const SHARE_SOURCE_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
export const SHARE_PENDING_COOLDOWN_MS = 24 * 60 * 60 * 1000;
export const SHARE_MIN_GAP_MS = 90 * 60 * 1000;
function normalize(raw) {
    if (raw === undefined || raw === null || typeof raw !== 'object') {
        return { sources: {} };
    }
    const sources = {};
    const rawSources = raw.sources;
    if (rawSources !== undefined && rawSources !== null && typeof rawSources === 'object' && !Array.isArray(rawSources)) {
        for (const [id, value] of Object.entries(rawSources)) {
            if (value === null || typeof value !== 'object' || Array.isArray(value))
                continue;
            const row = value;
            sources[id] = {
                ...(typeof row['citedAt'] === 'string' && row['citedAt'] !== '' ? { citedAt: row['citedAt'] } : {}),
                ...(typeof row['shownAt'] === 'string' && row['shownAt'] !== '' ? { shownAt: row['shownAt'] } : {}),
            };
        }
    }
    return {
        ...(typeof raw.lastShareAt === 'string' && raw.lastShareAt !== '' ? { lastShareAt: raw.lastShareAt } : {}),
        ...(typeof raw.lastPage === 'string' && raw.lastPage !== '' ? { lastPage: raw.lastPage } : {}),
        ...(typeof raw.lastPageAt === 'string' && raw.lastPageAt !== '' ? { lastPageAt: raw.lastPageAt } : {}),
        sources,
    };
}
function age(now, stamp) {
    if (stamp === undefined)
        return undefined;
    const at = Date.parse(stamp);
    if (!Number.isFinite(at))
        return undefined;
    return now - at;
}
export function createShareLedger(ledger) {
    const read = () => normalize(ledger.read(LEDGER_KEYS.share));
    const write = (change) => {
        ledger.update(LEDGER_KEYS.share, (prev) => change(normalize(prev)));
    };
    return {
        lastShareAt: () => read().lastShareAt,
        samePage(page) {
            return page.entries.length > 0 && read().lastPage === page.signature;
        },
        isCooling(id, pending, now) {
            const state = read().sources[id];
            if (state === undefined)
                return false;
            const since = age(now, pending ? state.shownAt : state.citedAt);
            if (since === undefined)
                return false;
            return since >= 0 && since < (pending ? SHARE_PENDING_COOLDOWN_MS : SHARE_SOURCE_COOLDOWN_MS);
        },
        recordPage(page, at) {
            write((prev) => {
                const sources = { ...prev.sources };
                for (const entry of page.entries) {
                    if (!entry.pending)
                        continue;
                    sources[entry.id] = { ...(sources[entry.id] ?? {}), shownAt: at };
                }
                return { ...prev, lastPage: page.signature, lastPageAt: at, sources };
            });
        },
        recordShare(source, at) {
            write((prev) => {
                const sources = { ...prev.sources };
                if (source !== undefined && source !== '') {
                    sources[source] = { ...(sources[source] ?? {}), citedAt: at };
                }
                return { ...prev, lastShareAt: at, sources };
            });
        },
    };
}
