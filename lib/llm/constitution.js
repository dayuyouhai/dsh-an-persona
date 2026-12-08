import { renderCore } from '../memory/core.js';
import { renderConstitution } from '../kernel/identity/constitution.js';
import { profileSelfLine, profileLifeLine } from '../memory/presets.js';
import { profileSettingLine } from '../memory/persona_compile.js';
import { relationRuleLines, } from '../memory/persona_context.js';
export function createConstitution(deps) {
    return () => {
        const profile = deps.profile();
        const kind = deps.contextKind?.() ?? 'owner';
        return renderConstitution({
            lawText: renderCore(deps.core()),
            must: profile.must,
            forbid: profile.forbid,
            context: deps.contextLines?.() ?? [],
            personLines: deps.personLines(),
            relation: relationRuleLines(kind),
            self: profileSelfLine(profile),
            active: deps.active(),
            kind,
            ...(kind === 'owner' ? { life: profileLifeLine(profile) } : {}),
            setting: profileSettingLine(profile, kind, deps.learnedTics?.() ?? []),
            growth: deps.growth(),
        });
    };
}
