import { OWNER_PERSON, OWNER_SCOPE } from './scope.js';
export { OWNER_PERSON };
const PERSON_PATTERN = /^person:(owner|[a-z0-9][a-z0-9-]{2,63})$/;
export function normalizePersonId(raw) {
    if (typeof raw !== 'string')
        return { ok: false, reason: 'not-a-string' };
    const value = raw.trim();
    if (value === '')
        return { ok: false, reason: 'empty' };
    if (!PERSON_PATTERN.test(value))
        return { ok: false, reason: 'bad-person-shape' };
    return { ok: true, personId: value };
}
export function personOfScope(scope) {
    if (scope === OWNER_SCOPE)
        return OWNER_PERSON;
    return `person:p${digest(scope)}`;
}
function digest(value) {
    let a = 0x811c9dc5;
    let b = 0xc2b2ae35;
    for (let index = 0; index < value.length; index += 1) {
        const code = value.charCodeAt(index);
        a = Math.imul(a ^ code, 0x01000193) >>> 0;
        b = Math.imul(b ^ (code + index), 0x85ebca77) >>> 0;
    }
    return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0');
}
