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
    const safe = {
        ...input,
        memories: input.memories.filter((hit) => audience === 'guest'
            ? scopeKind(hit.sourceScope) !== 'owner' && (hit.sourceScope === scope || scopeKind(hit.sourceScope) === 'public')
            : scopeKind(hit.sourceScope) === 'public'),
    };
    const forbidden = new Set(fieldsForbidden(audience));
    const registered = new Set(PROMPT_FIELDS);
    const writable = safe;
    for (const key of Object.keys(writable)) {
        if (key === 'memories')
            continue;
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
