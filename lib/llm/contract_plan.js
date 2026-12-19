export const PLAN_OP_LIMIT = 4;
function asRecord(raw) {
    return typeof raw === 'object' && raw !== null ? raw : undefined;
}
function asString(raw, max) {
    if (typeof raw !== 'string')
        return undefined;
    const text = raw.trim();
    return text === '' ? undefined : text.slice(0, max);
}
function planOpOf(raw) {
    const record = asRecord(raw);
    if (record === undefined)
        return undefined;
    const op = record['op'];
    if (op !== 'add' && op !== 'start' && op !== 'done' && op !== 'drop')
        return undefined;
    const idRaw = asString(record['id'], 8);
    const id = idRaw === undefined ? undefined : idRaw.toUpperCase();
    if (op !== 'add' && (id === undefined || !/^P\d{1,3}$/u.test(id)))
        return undefined;
    if (op === 'add') {
        const text = asString(record['text'], 80);
        if (text === undefined)
            return undefined;
        const statusRaw = record['status'];
        const status = statusRaw === 'planned' || statusRaw === 'doing' ? statusRaw : undefined;
        const startAt = asString(record['startAt'], 64);
        const endAt = asString(record['endAt'], 64);
        return {
            op,
            text,
            ...(status === undefined ? {} : { status }),
            ...(startAt === undefined ? {} : { startAt }),
            ...(endAt === undefined ? {} : { endAt }),
        };
    }
    return { op, ...(id === undefined ? {} : { id }) };
}
export function parsePlanOps(raw) {
    const list = Array.isArray(raw) ? raw : raw === undefined || raw === null ? [] : [raw];
    const ops = list.slice(0, PLAN_OP_LIMIT).map(planOpOf).filter((item) => item !== undefined);
    return ops.length === 0 ? undefined : ops;
}
