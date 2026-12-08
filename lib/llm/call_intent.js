const CALL_NAME = /^[a-z][a-z0-9_.-]{0,39}$/;
function asRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
        ? value
        : {};
}
function asString(value, max) {
    if (typeof value !== 'string')
        return undefined;
    const text = value.trim();
    return text === '' || text.length > max ? undefined : text;
}
export function parseCallIntent(raw) {
    const record = asRecord(raw);
    const name = asString(record['name'], 64);
    if (name === undefined || !CALL_NAME.test(name))
        return { ok: false, error: 'call-requires-name' };
    const argsRaw = record['args'];
    if (argsRaw !== undefined && (typeof argsRaw !== 'object' || argsRaw === null || Array.isArray(argsRaw))) {
        return { ok: false, error: 'call-args-must-be-object' };
    }
    const json = (() => {
        try {
            return JSON.stringify(argsRaw ?? {});
        }
        catch {
            return undefined;
        }
    })();
    if (json === undefined)
        return { ok: false, error: 'call-args-not-json' };
    if (json.length > 4096)
        return { ok: false, error: 'call-args-too-large' };
    return { ok: true, intent: { name, ...(argsRaw === undefined ? {} : { args: argsRaw }) } };
}
