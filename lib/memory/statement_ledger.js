const FACT_MAX_CHARS = 12;
const STATEMENT_MAX_CHARS = 40;
const QUESTION = /[？?]|什么|怎么|为什么|哪|谁|是不是|吗|呢|啥|多少/u;
const STATEMENT_CUE = /喜欢|讨厌|吃|喝|睡|住|胃|习惯|怕|过敏|忌口|不爱|不吃|饭|外卖|在|到/u;
const PREF_OBJECT = /(?:喜欢|爱|讨厌|不喜欢)([^，。！？、\s]{2,12})/u;
const PLACE_TEXT = /(?:在|到)[^，。！？]{0,16}/u;
const PLACE_QUERY = /(?:在哪|哪里|什么地方|哪个地方|位置|在哪儿)/u;
const PLACE_ANSWER = /(?:我刚才|我现在|我刚|我正|我)?在[^，。！？]{1,12}(?:了|呢|呀|啊|吧|。|，|$)/u;
const PLACE_WORD = /工作台|公司|家|屋|房|学校|医院|店|楼|桌|床|沙发|厨房|办公室|工位|客厅|卧室|外面|楼下|楼上|门口|路上|这儿|那里|这边|那边/u;
export function isQuestion(text) {
    return QUESTION.test(text);
}
export function isPlaceQuery(text) {
    return PLACE_QUERY.test(text);
}
export function preferenceObjectOf(text) {
    const match = PREF_OBJECT.exec(text.trim());
    const object = match?.[1]?.trim() ?? '';
    if (object.length < 2 || isQuestion(object))
        return '';
    return object;
}
export function isStatementText(text) {
    const value = text.trim();
    if (value.length < 2 || value.length > STATEMENT_MAX_CHARS)
        return false;
    if (isQuestion(value))
        return false;
    return /我|^不|没/u.test(value) || STATEMENT_CUE.test(value);
}
export function statementOf(entry, who = '') {
    if (entry.role !== 'user')
        return undefined;
    const text = entry.text.trim();
    if (text.length < 2 || text.length > STATEMENT_MAX_CHARS)
        return undefined;
    if (isQuestion(text))
        return undefined;
    const preference = preferenceObjectOf(text);
    const kind = preference !== ''
        ? 'preference'
        : PLACE_TEXT.test(text) && /我/u.test(text)
            ? 'place'
            : text.length <= FACT_MAX_CHARS
                ? 'utterance/short'
                : isStatementText(text)
                    ? 'statement'
                    : undefined;
    if (kind === undefined)
        return undefined;
    return { quote: text, chatId: '', kind, ...(who === '' ? {} : { who }) };
}
export function writeStatement(store, scope, entry) {
    if (store === undefined)
        return undefined;
    const body = statementOf(entry, scope);
    if (body === undefined)
        return undefined;
    const id = `st:${entry.id}`;
    store.put({
        id,
        at: entry.at,
        scope,
        quote: body.quote,
        chatId: entry.id,
        kind: body.kind,
        who: scope,
    });
    return id;
}
export function backfillStatements(store, entries, scope, now = new Date()) {
    if (store === undefined || store.hasBackfill())
        return 0;
    const rows = [];
    for (const entry of entries) {
        const body = statementOf(entry, scope);
        if (body === undefined)
            continue;
        rows.push({
            id: `st:${entry.id}`,
            at: entry.at,
            scope,
            quote: body.quote,
            chatId: entry.id,
            kind: body.kind,
            who: scope,
        });
    }
    for (let at = 0; at < rows.length; at += 500) {
        store.putMany(rows.slice(at, at + 500));
    }
    store.markBackfill(now.toISOString());
    return rows.length;
}
export function readStatements(store, options) {
    if (store === undefined)
        return [];
    const query = options.query.trim();
    if (query === '')
        return [];
    const limit = Math.max(1, Math.min(500, options.limit));
    const base = {
        ...(options.since === undefined ? {} : { since: options.since }),
        ...(options.until === undefined ? {} : { until: options.until }),
        ...(options.scope === undefined ? {} : { scope: options.scope }),
    };
    if (isPlaceQuery(query)) {
        const rows = store.recent({ ...base, limit: 5000 });
        const rankOf = (row) => {
            let score = 0;
            if (/我刚才在/u.test(row.quote))
                score += 4;
            if (PLACE_ANSWER.test(row.quote))
                score += 2;
            if (PLACE_WORD.test(row.quote))
                score += 2;
            score += options.needles.filter((needle) => row.quote.includes(needle)).length;
            return score;
        };
        return rows
            .filter((row) => row.quote !== '' && PLACE_ANSWER.test(row.quote) && !isQuestion(row.quote))
            .sort((left, right) => rankOf(right) - rankOf(left))
            .slice(0, limit);
    }
    return store.search(options.needles, { ...base, limit });
}
