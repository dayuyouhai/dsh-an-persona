const NUMBER_WITH_UNIT = /\d{1,4}\s*(?:个\s*)?(?:年|月|日|号|点|时|分|秒|天|周|星期|岁|次|回|分钟|小时)/gu;
const CLOCK = /\d{1,2}\s*[:：]\s*\d{2}/gu;
const DATE = /\d{4}\s*[-/年]\s*\d{1,2}\s*[-/月]\s*\d{1,2}\s*日?/gu;
const QUOTED = /[「“"]([^」”"]{2,60})[」”"]/gu;
function flat(text) {
    return text.replace(/\s+/gu, ' ').trim();
}
function corpusOf(input) {
    const source = input.source === undefined
        ? undefined
        : input.sources.find((item) => item.id === input.source)?.text;
    return flat([
        ...(source === undefined ? [] : [source]),
        ...input.sources.map((item) => item.text),
        ...input.evidence,
    ].join('\n'));
}
function tokensOf(text) {
    const out = [];
    for (const pattern of [NUMBER_WITH_UNIT, CLOCK, DATE]) {
        pattern.lastIndex = 0;
        for (const match of text.matchAll(pattern)) {
            const token = flat(match[0] ?? '');
            if (token !== '')
                out.push(token);
        }
    }
    return [...new Set(out)];
}
function normalize(text) {
    return flat(text)
        .replace(/\s+/gu, '')
        .replace(/[：]/gu, ':')
        .replace(/[／]/gu, '/');
}
function grounded(token, corpus) {
    const needle = normalize(token);
    if (needle === '')
        return true;
    if (normalize(corpus).includes(needle))
        return true;
    const digits = token.match(/\d+/u)?.[0];
    const unit = token.match(/[年月日号点时分秒天周星期岁次回]|分钟|小时|个月/u)?.[0];
    if (digits === undefined || unit === undefined)
        return false;
    return normalize(corpus).includes(digits) && normalize(corpus).includes(unit);
}
export function createMomentFactGate(deps) {
    return async (input) => {
        const said = flat(input.messages.join(' '));
        if (said === '')
            return { ok: true };
        const corpus = corpusOf(input);
        if (input.source !== undefined && !input.sources.some((item) => item.id === input.source)) {
            return { ok: false, reason: 'fact:source-missing' };
        }
        for (const token of tokensOf(said)) {
            if (!grounded(token, corpus))
                return { ok: false, reason: `fact:ungrounded:${token}` };
        }
        for (const match of said.matchAll(QUOTED)) {
            const quote = flat(match[1] ?? '');
            if (quote === '')
                continue;
            if (!normalize(corpus).includes(normalize(quote))) {
                return { ok: false, reason: 'fact:quote-unfounded' };
            }
        }
        if (input.source !== undefined && deps.check !== undefined && deps.ready?.() === true) {
            const source = input.sources.find((item) => item.id === input.source);
            if (source !== undefined) {
                try {
                    const verdicts = await deps.check([{ quote: source.text, claim: said }]);
                    if (!Array.isArray(verdicts))
                        return { ok: true };
                    if (verdicts[0]?.verdict === 'contradicted')
                        return { ok: false, reason: 'fact:contradicted' };
                }
                catch {
                }
            }
        }
        return { ok: true };
    };
}
