import { OWNER_SCOPE } from '../core/scope.js';
import { OWNER_PERSON } from '../core/identity.js';
export function createDayCueSearcher(deps) {
    const DAY_ID = /^day-(\d{4}-\d{2}-\d{2})$/;
    return async (query) => {
        const text = query.trim();
        if (text === '')
            return [];
        const dates = new Map();
        const take = (kind, id, score) => {
            if (kind !== 'day')
                return;
            const match = DAY_ID.exec(id);
            if (match?.[1] === undefined)
                return;
            const date = match[1];
            const entry = deps.store.get(date);
            if (entry === undefined || entry.status === 'draft')
                return;
            const prior = dates.get(date);
            if (prior === undefined || score > prior)
                dates.set(date, score);
        };
        try {
            deps.records.searchCues(text, 24).forEach((hit, index) => take(hit.kind, hit.id, 1000 - index));
        }
        catch { }
        try {
            deps.records.searchKeys(text, 24).forEach((hit, index) => take(hit.kind, hit.id, 500 - index));
        }
        catch { }
        try {
            const request = { kinds: ['records'], query: text, limit: 8, sourceScope: OWNER_SCOPE, personId: OWNER_PERSON };
            const hits = deps.lookup(await deps.vectorize(request));
            hits.forEach((hit, index) => {
                if (hit.kind === 'records')
                    take('day', hit.id, 100 - index);
            });
        }
        catch { }
        return [...dates.entries()].sort((left, right) => right[1] - left[1] || right[0].localeCompare(left[0])).map(([date]) => date);
    };
}
