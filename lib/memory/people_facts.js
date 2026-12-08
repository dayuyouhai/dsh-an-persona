const MAX_QUOTE_CHARS = 60;
const MAX_QUOTES = 6;
export function normalizeQuote(input) {
    const chatId = (input.chatId ?? '').trim();
    const quote = (input.quote ?? '').trim().slice(0, MAX_QUOTE_CHARS);
    const at = (input.at ?? '').trim();
    if (chatId === '' || quote === '' || at === '')
        return undefined;
    return { chatId, quote, at };
}
export function mergeQuotes(current, incoming) {
    const merged = [];
    for (const item of [...(incoming ?? []), ...(current ?? [])]) {
        if (item.quote === '' || item.chatId === '')
            continue;
        if (merged.some((other) => other.chatId === item.chatId && other.quote === item.quote))
            continue;
        merged.push(item);
        if (merged.length >= MAX_QUOTES)
            break;
    }
    return merged;
}
export function factVisible(item) {
    return item.kind !== 'fact' || item.audit === undefined || item.audit.status === 'active';
}
export function visibleImpressions(list) {
    return list.filter(factVisible);
}
export function factsOf(list) {
    return list
        .filter((item) => item.kind === 'fact' && item.closed !== true && item.supersededBy === undefined)
        .filter(factVisible)
        .sort((left, right) => right.weight - left.weight
        || (right.lastAt ?? '').localeCompare(left.lastAt ?? '')
        || right.hits - left.hits);
}
export function factsFromCard(card) {
    if (card.facts === undefined)
        return factsOf(card.impressions);
    return card.facts.map((fact) => ({
        id: fact.id,
        kind: 'fact',
        text: fact.text,
        why: '事实台账 active',
        basedOn: [],
        weight: 3,
        hits: 1,
        firstAt: fact.validFrom,
        lastAt: fact.updatedAt,
        quotes: fact.quotes,
        audit: {
            status: 'active',
            claim: fact.text,
            evidence: fact.quotes[0]?.quote ?? '',
            verifier: fact.source,
            verifiedAt: fact.updatedAt,
        },
    }));
}
export function factDisplayText(item) {
    const claim = item.audit?.status === 'active' ? item.audit.claim.trim() : '';
    return claim === '' ? item.text.trim() : claim;
}
export function confirmFacts(list, ids, now = new Date().toISOString()) {
    const targets = new Set(ids.filter((id) => id !== ''));
    if (targets.size === 0)
        return list;
    let hit = false;
    const next = list.map((item) => {
        if (item.kind !== 'fact' || !targets.has(item.id) || item.closed === true)
            return item;
        hit = true;
        return { ...item, weight: Math.min(5, Math.max(1, item.weight) + 1), hits: item.hits + 1, lastAt: now };
    });
    return hit ? next : list;
}
export function factTextOf(item) {
    const text = factDisplayText(item);
    const quote = item.quotes?.[0];
    if (quote === undefined)
        return text;
    const date = new Date(quote.at);
    const when = Number.isNaN(date.getTime())
        ? ''
        : `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
    if (text === quote.quote.trim()) {
        return `他说「${quote.quote}」${when === '' ? '' : `（${when}）`}`;
    }
    return `${text}（${when === '' ? '' : `${when} `}他说「${quote.quote}」）`;
}
