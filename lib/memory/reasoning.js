const KIND = 'reasoning';
const MAX_RECENT = 500;
function asEntry(raw) {
    if (typeof raw !== 'object' || raw === null)
        return undefined;
    const parsed = raw;
    if (typeof parsed.at !== 'string' || typeof parsed.text !== 'string')
        return undefined;
    if (parsed.text.trim() === '')
        return undefined;
    return {
        id: typeof parsed.id === 'string' ? parsed.id : '',
        at: parsed.at,
        text: parsed.text,
        ...(typeof parsed.trigger === 'string' && parsed.trigger !== '' ? { trigger: parsed.trigger } : {}),
        ...(typeof parsed.said === 'string' && parsed.said !== '' ? { said: parsed.said } : {}),
        ...(typeof parsed.turnId === 'string' && parsed.turnId !== '' ? { turnId: parsed.turnId } : {}),
    };
}
export function createReasoningLog(db, options = {}) {
    const now = options.now ?? (() => new Date());
    const scope = options.scope;
    const empty = !db;
    let counter = 0;
    let writeFailures = 0;
    if (db === undefined) {
        return {
            record: () => undefined,
            rows: () => [],
            search: () => [],
            count: () => 0,
            writeFailures: () => 0,
        };
    }
    const parseRows = (rows) => {
        const out = [];
        for (const row of rows) {
            const entry = asEntry(row);
            if (entry !== undefined)
                out.push(entry);
        }
        return out;
    };
    return {
        record(input) {
            if (empty)
                return undefined;
            const text = input.text;
            if (typeof text !== 'string' || text.trim() === '')
                return undefined;
            counter += 1;
            const at = input.at ?? now().toISOString();
            const entry = {
                id: `${input.scope ?? scope ?? 'u-1'}-${at}-${counter.toString(36)}`,
                at,
                text,
                ...(input.trigger === undefined || input.trigger === '' ? {} : { trigger: input.trigger }),
                ...(input.said === undefined || input.said === '' ? {} : { said: input.said }),
                ...(input.turnId === undefined || input.turnId === '' ? {} : { turnId: input.turnId }),
            };
            try {
                db.put({
                    kind: KIND,
                    id: entry.id,
                    at: entry.at,
                    body: entry,
                    text: entry.said === undefined ? entry.text : `${entry.said}\n${entry.text}`,
                    scope: input.scope ?? scope,
                });
            }
            catch (error) {
                writeFailures += 1;
                options.onFailure?.(error);
            }
            return entry;
        },
        rows(options) {
            const limit = Math.max(1, Math.min(MAX_RECENT, Math.round(options.limit)));
            const entries = parseRows(db.list(KIND, {
                limit,
                oldest: options.oldest === true,
                scope,
                ...(options.since === undefined ? {} : { since: options.since }),
                ...(options.until === undefined ? {} : { until: options.until }),
            }));
            return options.oldest === true ? entries : entries.reverse();
        },
        search(query, searchOptions = {}) {
            try {
                return db.search(KIND, query, { ...searchOptions, scope });
            }
            catch {
                return [];
            }
        },
        count() {
            return db.count(KIND, scope);
        },
        writeFailures() {
            return writeFailures;
        },
    };
}
