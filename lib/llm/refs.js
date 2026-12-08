const MAX_QUOTE_CHARS = 80;
const MAX_COMMITMENT_TEXT_CHARS = 60;
export function refList(raw) {
    if (!Array.isArray(raw))
        return undefined;
    const out = [];
    for (const item of raw) {
        const n = typeof item === 'number' ? item : typeof item === 'string' ? Number.parseInt(item, 10) : Number.NaN;
        if (!Number.isInteger(n) || n < 1)
            continue;
        if (!out.includes(n))
            out.push(n);
    }
    return out.length === 0 ? undefined : out;
}
export function remindList(raw, nowMs, max) {
    if (!Array.isArray(raw))
        return undefined;
    const out = [];
    const seenNo = new Set();
    for (const item of raw) {
        const record = typeof item === 'object' && item !== null ? item : {};
        const noRaw = record['no'];
        const no = typeof noRaw === 'number' ? noRaw : typeof noRaw === 'string' ? Number.parseInt(noRaw, 10) : Number.NaN;
        const hasNo = Number.isInteger(no) && no >= 1;
        if (hasNo && seenNo.has(no))
            continue;
        const textRaw = record['text'];
        const text = typeof textRaw === 'string' ? textRaw.trim() : '';
        if (hasNo === (text !== ''))
            continue;
        const quoteRaw = record['quote'];
        const quote = typeof quoteRaw === 'string' ? quoteRaw.trim() : '';
        if (quote === '')
            continue;
        const atRaw = record['at'];
        if (typeof atRaw !== 'string')
            continue;
        const trimmed = atRaw.trim();
        if (trimmed === '')
            continue;
        const at = Date.parse(trimmed);
        if (!Number.isFinite(at) || at <= nowMs - PAST_GRACE_MS)
            continue;
        if (hasNo)
            seenNo.add(no);
        out.push({
            ...(hasNo ? { no } : {}),
            ...(text === '' ? {} : { text: text.slice(0, MAX_TEXT_CHARS) }),
            at: new Date(at).toISOString(),
            quote: quote.slice(0, MAX_QUOTE_CHARS),
        });
        if (out.length >= max)
            break;
    }
    return out.length === 0 ? undefined : out;
}
export function commitmentList(raw, max) {
    if (!Array.isArray(raw))
        return undefined;
    const out = [];
    for (const item of raw) {
        const record = typeof item === 'object' && item !== null ? item : {};
        const text = typeof record['text'] === 'string' ? record['text'].trim() : '';
        const quote = typeof record['quote'] === 'string' ? record['quote'].trim() : '';
        const action = typeof record['action'] === 'string' ? record['action'].trim() : '';
        const done = typeof record['done'] === 'string' ? record['done'].trim() : '';
        if (text === '' || quote === '' || action === '' || done === '')
            continue;
        if (out.some((entry) => entry.text === text))
            continue;
        out.push({
            text: text.slice(0, MAX_COMMITMENT_TEXT_CHARS),
            quote: quote.slice(0, MAX_QUOTE_CHARS),
            action: action.slice(0, MAX_COMMITMENT_TEXT_CHARS),
            done: done.slice(0, MAX_COMMITMENT_TEXT_CHARS),
        });
        if (out.length >= max)
            break;
    }
    return out.length === 0 ? undefined : out;
}
const PAST_GRACE_MS = 60_000;
const MAX_TEXT_CHARS = 60;
