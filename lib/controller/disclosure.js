import { audienceOf, scopeKind } from '../core/scope.js';
import { fieldsForbidden, PROMPT_FIELDS } from '../llm/prompt_blocks.js';
export { audienceOf } from '../core/scope.js';
const STRUCTURAL = new Set([
    'state',
    'trigger',
    'inner',
    'triage',
    'scope',
    'turnId',
    'now',
]);
export function discloseReasonInput(input, scope) {
    const audience = audienceOf(scope);
    if (audience === 'owner')
        return input;
    const visible = (sourceScope) => audience === 'guest'
        ? scopeKind(sourceScope) !== 'owner' && (sourceScope === scope || scopeKind(sourceScope) === 'public')
        : scopeKind(sourceScope) === 'public';
    const safe = {
        ...input,
        ...(input.lookupPack === undefined
            ? {}
            : { lookupPack: { ...input.lookupPack, items: input.lookupPack.items.filter((item) => visible(item.raw.sourceScope)) } }),
    };
    const forbidden = new Set(fieldsForbidden(audience));
    const registered = new Set(PROMPT_FIELDS);
    const writable = safe;
    for (const key of Object.keys(writable)) {
        if (STRUCTURAL.has(key)) {
            if (key === 'triage')
                delete writable[key];
            continue;
        }
        if (!registered.has(key) || forbidden.has(key))
            delete writable[key];
    }
    return safe;
}
