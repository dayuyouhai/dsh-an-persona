const HAN = /[\u4e00-\u9fa5]/;
const SCAN_RUN = /[\u4e00-\u9fa5]+|[A-Za-z0-9]+/g;
function bigramsOfRun(run) {
    if (run.length === 1)
        return [run];
    const out = [];
    for (let index = 0; index + 1 < run.length; index += 1)
        out.push(run.slice(index, index + 2));
    return out;
}
export function tokenFields(text) {
    const bigrams = new Set();
    const unigrams = new Set();
    for (const match of text.matchAll(SCAN_RUN)) {
        const run = match[0];
        if (HAN.test(run)) {
            for (const token of bigramsOfRun(run))
                bigrams.add(token);
            for (const char of run)
                unigrams.add(char);
        }
        else {
            const lower = run.toLowerCase();
            bigrams.add(lower);
            unigrams.add(lower);
        }
    }
    return { bg: [...bigrams].join(' '), ug: [...unigrams].join(' ') };
}
export function bigramField(text) {
    return tokenFields(text).bg;
}
export function unigramField(text) {
    return tokenFields(text).ug;
}
export function queryTokens(query) {
    const trimmed = query.trim();
    if (trimmed === '')
        return [];
    const tokens = new Set();
    for (const match of trimmed.matchAll(SCAN_RUN)) {
        const run = match[0];
        if (HAN.test(run)) {
            for (const token of bigramsOfRun(run))
                tokens.add(token);
        }
        else {
            tokens.add(run.toLowerCase());
        }
    }
    return [...tokens];
}
function quote(token) {
    return `"${token.replace(/"/g, '""')}"`;
}
export function expressionOf(tokens) {
    if (tokens.length === 0)
        return undefined;
    const quoted = tokens.map(quote);
    return {
        strict: quoted.join(' '),
        loose: quoted.join(' OR '),
    };
}
export function matchExpression(query) {
    return expressionOf(queryTokens(query));
}
const STOP_CHARS = new Set([
    '不', '是', '的', '了', '我', '你', '他', '她', '它', '这', '那', '么',
    '就', '都', '还', '要', '会', '说', '在', '个', '和', '与', '但', '也',
    '又', '才', '把', '被', '给', '让', '对', '从', '到', '吗', '呢', '吧',
    '啊', '呀', '嘛', '哦', '嗯', '着', '过',
]);
export function pruneTokens(tokens) {
    if (tokens.length <= 3)
        return tokens;
    const kept = tokens.filter((token) => {
        if (token.length !== 2)
            return true;
        const [first, second] = token;
        if (first === undefined || second === undefined)
            return true;
        return !(STOP_CHARS.has(first) || STOP_CHARS.has(second));
    });
    return kept.length > 0 ? kept : tokens;
}
