import { aliveTokens, orderByWeighted, weightsOf } from './relevance.js';
import { expressionOf, pruneTokens, queryTokens } from './text.js';
const DEFAULT_LIMIT = 20;
function numberish(raw) {
    if (typeof raw === 'number')
        return raw;
    if (typeof raw === 'bigint')
        return Number(raw);
    return 0;
}
export function createRecordSearch(deps) {
    const { prepare, parse, clampLimit } = deps;
    const dfOf = (token) => {
        try {
            const row = prepare('SELECT count(*) AS c FROM records_fts WHERE records_fts MATCH ?').get(`"${token.replace(/"/g, '""')}"`);
            return numberish(row?.['c']);
        }
        catch {
            return 0;
        }
    };
    const coreTokens = (tokens) => {
        if (tokens.length <= 3)
            return tokens;
        const pruned = pruneTokens(tokens);
        if (pruned.length <= 1)
            return tokens;
        if (pruned.length <= 3)
            return pruned;
        const total = numberish(prepare('SELECT count(*) AS c FROM records').get()?.['c']);
        if (total === 0)
            return pruned;
        const scored = pruned
            .map((token) => ({ token, df: dfOf(token) }))
            .filter((row) => row.df > 0)
            .sort((left, right) => left.df - right.df);
        if (scored.length === 0)
            return pruned;
        const kept = scored.filter((row) => row.df / total <= 0.1);
        const use = kept.length > 0 ? kept : scored.slice(0, 3);
        return use.slice(0, 6).map((row) => row.token);
    };
    return (kind, query, options = {}) => {
        const rawTokens = queryTokens(query);
        const tokens = coreTokens(rawTokens);
        if (tokens.length === 0)
            return [];
        const alive = aliveTokens(tokens, dfOf);
        const usable = alive.length > 0 ? alive : tokens;
        const rankTokens = aliveTokens(rawTokens, dfOf);
        const expression = expressionOf(usable);
        if (expression === undefined)
            return [];
        const limit = clampLimit(options.limit, DEFAULT_LIMIT);
        const run = (match, take) => {
            const clauses = ['records_fts MATCH ?', 'r.kind = ?'];
            const params = [match, kind];
            if (options.scope !== undefined && options.scope !== '') {
                clauses.push('r.scope = ?');
                params.push(options.scope);
            }
            if (options.since !== undefined && options.since !== '') {
                clauses.push('r.at >= ?');
                params.push(options.since);
            }
            if (options.until !== undefined && options.until !== '') {
                clauses.push('r.at <= ?');
                params.push(options.until);
            }
            const order = options.order === 'oldest'
                ? 'r.at ASC, r.rid ASC'
                : options.order === 'recent'
                    ? 'r.at DESC, r.rid DESC'
                    : 'bm25(records_fts)';
            const sql = `SELECT r.body AS body FROM records_fts
        JOIN records r ON r.rid = records_fts.rid
        WHERE ${clauses.join(' AND ')}
        ORDER BY ${order}
        LIMIT ?`;
            let rows;
            try {
                rows = prepare(sql).all(...params, take);
            }
            catch {
                return [];
            }
            const out = [];
            for (const row of rows) {
                const body = typeof row['body'] === 'string' ? row['body'] : '';
                const parsed = parse(body);
                if (parsed !== undefined)
                    out.push({ body, value: parsed });
            }
            return out;
        };
        const rankByWeight = (rows) => {
            const total = numberish(prepare('SELECT count(*) AS c FROM records').get()?.['c']);
            return orderByWeighted(rows, weightsOf(rankTokens, total, dfOf), (row) => row.body);
        };
        const strict = run(expression.strict, limit);
        if (strict.length > 0)
            return strict.map((row) => row.value);
        if (usable.length <= 1)
            return [];
        if (usable.length <= 4) {
            const union = new Map();
            for (let drop = 0; drop < usable.length; drop += 1) {
                const rest = usable.filter((_token, at) => at !== drop);
                const partial = expressionOf(rest);
                if (partial === undefined)
                    continue;
                for (const row of run(partial.strict, limit))
                    if (!union.has(row.body))
                        union.set(row.body, row);
            }
            if (union.size > 0) {
                return rankByWeight([...union.values()])
                    .slice(0, limit)
                    .map((row) => row.value);
            }
        }
        const union = new Map();
        const perToken = Math.max(20, limit * 3);
        for (const token of rankTokens) {
            const partial = expressionOf([token]);
            if (partial === undefined)
                continue;
            for (const row of run(partial.strict, perToken))
                if (!union.has(row.body))
                    union.set(row.body, row);
        }
        return rankByWeight([...union.values()])
            .slice(0, limit)
            .map((row) => row.value);
    };
}
