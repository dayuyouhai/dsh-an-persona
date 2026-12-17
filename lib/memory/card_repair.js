import { normalizeFactQuote, parseFactQuotes } from './fact_quote.js';
function text(value) {
    return typeof value === 'string' ? value : '';
}
function rawArray(raw) {
    if (typeof raw === 'string') {
        try {
            const parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed : undefined;
        }
        catch {
            return undefined;
        }
    }
    return Array.isArray(raw) ? raw : undefined;
}
export function createCardRepair(options) {
    const db = options.db;
    const now = options.now ?? (() => Date.now());
    let running = false;
    let stopped = false;
    let scanned = 0;
    let repaired = 0;
    let unresolved = 0;
    let lastAt;
    let lastError;
    const unresolvedIds = new Set();
    const rows = () => db.prepare('SELECT id, quote, chat_id, quote_at, quotes FROM fact_claims ORDER BY id').all();
    const status = () => ({
        running,
        scanned,
        repaired,
        unresolved,
        ...(lastAt === undefined ? {} : { lastAt }),
        ...(lastError === undefined ? {} : { lastError }),
    });
    const tick = async () => {
        if (running || stopped)
            return 'skipped';
        running = true;
        let worked = false;
        try {
            let batch = 0;
            for (const row of rows()) {
                if (batch >= 20)
                    break;
                if (row.id === '' || unresolvedIds.has(row.id))
                    continue;
                const fallback = normalizeFactQuote({ chatId: text(row.chat_id), quote: text(row.quote), at: text(row.quote_at) });
                const current = rawArray(row.quotes);
                const parsed = parseFactQuotes(row.quotes, fallback);
                const hasString = current !== undefined && current.some((item) => typeof item === 'string');
                const empty = current === undefined || current.length === 0;
                if (parsed.quotes.length === 0) {
                    unresolvedIds.add(row.id);
                    unresolved += 1;
                    scanned += 1;
                    worked = true;
                    continue;
                }
                if (!empty && !hasString && parsed.legacy.length === 0)
                    continue;
                const next = [...parsed.quotes, ...parsed.legacy];
                const nextJson = JSON.stringify(next);
                if (typeof row.quotes === 'string' && row.quotes.trim() === nextJson)
                    continue;
                const result = db.prepare('UPDATE fact_claims SET quotes = ? WHERE id = ? AND quotes IS ?')
                    .run(nextJson, row.id, typeof row.quotes === 'string' ? row.quotes : null);
                scanned += 1;
                if (Number(result.changes) > 0)
                    repaired += 1;
                worked = true;
                batch += 1;
            }
            lastAt = new Date(now()).toISOString();
            return worked ? 'done' : 'skipped';
        }
        catch (error) {
            lastError = error instanceof Error ? error.message : String(error);
            return 'skipped';
        }
        finally {
            running = false;
        }
    };
    const run = async () => {
        stopped = false;
        for (;;) {
            if (stopped)
                break;
            const result = await tick();
            if (result === 'skipped')
                break;
            await Promise.resolve();
        }
        return status();
    };
    return {
        status,
        tick,
        run,
        stop: () => { stopped = true; },
    };
}
