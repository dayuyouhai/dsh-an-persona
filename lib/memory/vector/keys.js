import { createHash } from 'node:crypto';
function digest(text) {
    return createHash('sha1').update(text).digest('hex').slice(0, 10);
}
export function chatKey(at, role, text) {
    return `c:${at}:${role}:${digest(text)}`;
}
export function chatKeyAt(key) {
    const matched = /^c:(.+):(?:user|persona):[0-9a-f]+$/u.exec(baseKeyOf(key));
    return matched?.[1];
}
export function eventKey(id, at, title) {
    return id !== undefined && id !== '' ? `e:${id}` : `e:${at}:${digest(title)}`;
}
export function mindKey(id, text) {
    return id !== undefined && id !== '' ? `m:${id}` : `m:${digest(text)}`;
}
export function subjectiveKey(key, at) {
    return `s:${key}:${at}`;
}
export function fileKey(id) {
    return `f:${id}`;
}
export function learnKey(id) {
    return `k:${id}`;
}
export function chunkKey(id) {
    return `ch:${id}`;
}
export function baseKeyOf(key) {
    const at = key.indexOf('#p');
    return at === -1 ? key : key.slice(0, at);
}
export function recordKey(kind, id, text) {
    return `r:${kind}:${id}:${digest(text)}`;
}
export function parseRecordKey(key) {
    if (!key.startsWith('r:'))
        return undefined;
    const rest = key.slice(2);
    const last = rest.lastIndexOf(':');
    if (last <= 0)
        return undefined;
    const head = rest.slice(0, last);
    const colon = head.indexOf(':');
    if (colon <= 0)
        return undefined;
    const kind = head.slice(0, colon);
    const id = head.slice(colon + 1);
    return id === '' ? undefined : { kind, id };
}
