export const MAX_FACT_QUOTE_CHARS = 120;
export const MAX_CARD_QUOTES = 20;
function text(value) {
    return typeof value === 'string' ? value.trim() : '';
}
function bareQuote(value) {
    return value.replace(/\s+/gu, '').toLowerCase();
}
export function normalizeFactQuote(input) {
    const chatId = text(input.chatId);
    const quote = text(input.quote).slice(0, MAX_FACT_QUOTE_CHARS);
    const at = text(input.at);
    if (chatId === '' || quote === '' || at === '')
        return undefined;
    return { chatId, quote, at };
}
function keyOf(item) {
    return `${item.chatId}\u0000${item.quote}`;
}
export function parseFactQuotes(raw, fallback) {
    let parsed = raw;
    if (typeof raw === 'string') {
        try {
            parsed = raw.trim() === '' ? [] : JSON.parse(raw);
        }
        catch {
            parsed = [];
        }
    }
    const quotes = [];
    const legacy = [];
    const seen = new Set();
    const add = (item) => {
        const key = keyOf(item);
        if (seen.has(key))
            return;
        seen.add(key);
        quotes.push(item);
    };
    if (Array.isArray(parsed)) {
        for (const item of parsed) {
            if (typeof item === 'string') {
                const trimmed = item.trim();
                if (trimmed === '')
                    continue;
                if (fallback !== undefined && bareQuote(trimmed) === bareQuote(fallback.quote))
                    add(fallback);
                else
                    legacy.push(trimmed);
                continue;
            }
            if (typeof item !== 'object' || item === null)
                continue;
            const row = item;
            const quote = normalizeFactQuote({
                chatId: typeof row['chatId'] === 'string' ? row['chatId'] : '',
                quote: typeof row['quote'] === 'string' ? row['quote'] : '',
                at: typeof row['at'] === 'string' ? row['at'] : '',
            });
            if (quote !== undefined)
                add(quote);
        }
    }
    if (quotes.length === 0 && fallback !== undefined)
        add(fallback);
    quotes.sort((left, right) => left.at.localeCompare(right.at) || left.chatId.localeCompare(right.chatId) || left.quote.localeCompare(right.quote));
    return { quotes, legacy };
}
export function mergeFactQuotes(current, incoming, max = MAX_CARD_QUOTES) {
    const out = [];
    const seen = new Set();
    for (const candidate of [...(current ?? []), ...(incoming ?? [])]) {
        const quote = normalizeFactQuote(candidate);
        if (quote === undefined)
            continue;
        const key = keyOf(quote);
        if (seen.has(key))
            continue;
        seen.add(key);
        out.push(quote);
    }
    out.sort((left, right) => left.at.localeCompare(right.at) || left.chatId.localeCompare(right.chatId) || left.quote.localeCompare(right.quote));
    return out.slice(0, Math.max(1, max));
}
export function earliestFactQuote(quotes) {
    let best;
    for (const quote of quotes) {
        const normalized = normalizeFactQuote(quote);
        if (normalized === undefined)
            continue;
        if (best === undefined || normalized.at < best.at || (normalized.at === best.at && normalized.chatId < best.chatId))
            best = normalized;
    }
    return best;
}
