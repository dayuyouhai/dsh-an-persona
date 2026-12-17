import { block } from '../llm/prompt_blocks.js';
import { OWNER_SCOPE } from '../core/scope.js';
import { rootOf } from './consolidation_json.js';
import { judgeOutput } from './consolidation_verdict.js';
export async function runConsolidationModel(input) {
    let stop;
    let received = '';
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
                failure: result.reason === 'no-model' ? 'no-model' : 'busy',
                system,
                user,
            };
        }
        stop = result.stop;
        received = result.text;
        if (rootOf(received) === undefined) {
            const verdict = judgeOutput(received);
            return { ok: false, reason: verdict.reason, failure: verdict.failure, system, user };
        }
        return { ok: true, text: received, system, user };
    }
    catch (error) {
        const why = stop;
        return {
            ok: false,
            reason: why === undefined
                ? (error instanceof Error ? error.message : String(error))
                : `timeout-${why}:text=${received.length}`,
            failure: why === undefined ? 'broken' : 'timeout',
            system,
            user,
        };
    }
}
