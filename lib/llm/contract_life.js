export const LIFE_PATCH_LIMIT = 4;
function asRecord(raw) {
    return typeof raw === 'object' && raw !== null ? raw : undefined;
}
function asString(raw, max) {
    if (typeof raw !== 'string')
        return undefined;
    const text = raw.trim();
    return text === '' ? undefined : text.slice(0, max);
}
function lifeOf(raw) {
    const record = asRecord(raw);
    if (record === undefined)
        return undefined;
    const opRaw = record['op'];
    const slotRaw = record['slot'];
    const op = opRaw === 'set' || opRaw === 'open' || opRaw === 'confirm' || opRaw === 'close' ? opRaw : undefined;
    const slot = slotRaw === 'scene' || slotRaw === 'activity' || slotRaw === 'contact' ? slotRaw : undefined;
    if (op === undefined || slot === undefined)
        return undefined;
    const source = record['source'] === 'self' ? 'self' : 'user';
    const quote = asString(record['quote'], 300);
    if (quote === undefined)
        return undefined;
    const ref = asString(record['ref'], 8);
    const text = asString(record['text'], 120);
    const kindRaw = record['kind'];
    const kind = kindRaw === 'hug' || kindRaw === 'lean' || kindRaw === 'hand' || kindRaw === 'lap' || kindRaw === 'custom'
        ? kindRaw
        : undefined;
    const durationRaw = record['duration'];
    const duration = durationRaw === 'moment' || durationRaw === 'contact' || durationRaw === 'scene' ? durationRaw : undefined;
    const presenceRaw = record['presence'];
    const presence = presenceRaw === 'together' || presenceRaw === 'alone' || presenceRaw === 'unknown' ? presenceRaw : undefined;
    const confidenceRaw = record['confidence'];
    const confidence = typeof confidenceRaw === 'number' && Number.isFinite(confidenceRaw)
        ? Math.min(1, Math.max(0, confidenceRaw))
        : undefined;
    return {
        op,
        slot,
        source,
        quote,
        ...(ref === undefined ? {} : { ref }),
        ...(kind === undefined ? {} : { kind }),
        ...(text === undefined ? {} : { text }),
        ...(duration === undefined ? {} : { duration }),
        ...(presence === undefined ? {} : { presence }),
        ...(confidence === undefined ? {} : { confidence }),
    };
}
export function parseLifePatches(raw, max) {
    if (Array.isArray(raw)) {
        const many = raw.slice(0, max).map(lifeOf).filter((item) => item !== undefined);
        return many.length === 0 ? undefined : many;
    }
    const one = lifeOf(raw);
    return one === undefined ? undefined : [one];
}
