import { createConstitution } from '../../llm/constitution.js';
import { renderCore } from '../../memory/core.js';
import { renderConstitution } from '../../kernel/identity/constitution.js';
import { OWNER_SCOPE, scopeKind } from '../../core/scope.js';
export function createPersonaSource(deps) {
    return {
        self: (scope, known) => {
            const kind = scopeKind(scope === '' ? OWNER_SCOPE : scope);
            if (deps.extended?.() === false) {
                const text = renderConstitution({
                    lawText: renderCore(deps.core()),
                    must: '',
                    forbid: '',
                    context: [],
                    personLines: [],
                    relation: [],
                    self: '我还在，人格扩展没有装载',
                    active: deps.active(),
                    kind,
                    setting: '',
                    growth: '',
                }).trim();
                return { text, knownChars: 0 };
            }
            const card = known ? deps.personLines(scope).map((line) => line.trim()).filter((line) => line !== '') : [];
            const text = createConstitution({
                core: deps.core,
                profile: deps.profile,
                growth: () => (kind === 'owner' ? deps.growth() : ''),
                ...(deps.learnedTics === undefined ? {} : { learnedTics: deps.learnedTics }),
                personLines: () => card,
                contextKind: () => kind,
                active: deps.active,
            })().trim();
            return { text, knownChars: card.length === 0 ? 0 : card.join('\n').length };
        },
        now: (scope, inner) => deps.briefOf(scope, inner).trim(),
    };
}
