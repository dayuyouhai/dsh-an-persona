import { block } from '../llm/prompt_blocks.js';
import { OWNER_SCOPE } from '../core/scope.js';
import { rootOf } from './consolidation_json.js';
import { judgeOutput } from './consolidation_verdict.js';
export async function runConsolidationModel(input) {
    let system = input.system;
    let user = '';
    try {
        const result = await input.infer.run({
            purpose: 'consolidate',
            scope: input.scope ?? OWNER_SCOPE,
            systemBlocks: [block('consolidate.system', input.system)],
            blocks: input.blocks,
            evidence: input.turns
                .filter((turn) => turn.text.trim() !== '')
                .map((turn, index) => ({
                id: turn.id ?? `turn-${index}`,
                kind: 'chat',
                at: turn.at ?? '',
                text: turn.text,
                verified: true,
            })),
            temperature: 0.3,
        });
        system = result.system;
        user = result.user;
        if (!result.ok) {
            return {
                ok: false,
                reason: result.reason,
                failure: result.reason === 'no-model' ? 'no-model' : 'queue-full',
                system,
                user,
            };
        }
        if (rootOf(result.text) === undefined) {
            if (result.stop !== undefined) {
                return {
                    ok: false,
                    reason: `timeout-${result.stop}:text=${result.text.length}`,
                    failure: 'timeout',
                    system,
                    user,
                };
            }
            const verdict = judgeOutput(result.text);
            return { ok: false, reason: verdict.reason, failure: verdict.failure, system, user };
        }
        return { ok: true, text: result.text, system, user };
    }
    catch (error) {
        return {
            ok: false,
            reason: error instanceof Error ? error.message : String(error),
            failure: 'broken',
            system,
            user,
        };
    }
}
