const TYPES = ['fact', 'inference', 'state', 'speculation'];
const MAX_ITEMS = 3;
const MAX_ITEM_CHARS = 120;
function asRecord(raw) {
    return typeof raw === 'object' && raw !== null ? raw : {};
}
function asString(raw, limit) {
    if (typeof raw !== 'string')
        return undefined;
    const text = raw.trim();
    if (text === '')
        return undefined;
    return text.length <= limit ? text : text.slice(0, limit);
}
function asList(raw) {
    if (!Array.isArray(raw))
        return undefined;
    const items = raw
        .map((item) => asString(item, MAX_ITEM_CHARS))
        .filter((item) => item !== undefined)
        .slice(0, MAX_ITEMS);
    return items.length === 0 ? undefined : items;
}
export function parseClaim(raw) {
    const record = asRecord(raw);
    const typeRaw = record['type'];
    const type = TYPES.find((item) => item === typeRaw);
    if (type === undefined)
        return undefined;
    const evidence = asList(record['evidence']);
    const basedOn = asList(record['basedOn']);
    const bridge = asString(record['bridge'], MAX_ITEM_CHARS);
    return {
        type,
        ...(evidence === undefined ? {} : { evidence }),
        ...(basedOn === undefined ? {} : { basedOn }),
        ...(bridge === undefined ? {} : { bridge }),
    };
}
