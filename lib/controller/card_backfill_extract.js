import { block } from '../llm/prompt_blocks.js';
import { DEFAULT_WHO } from '../memory/events.js';
import { consolidationSystem } from './consolidation_prompt.js';
import { renderScript } from './consolidation_run.js';
import { runConsolidationModel } from './consolidation_model.js';
import { extractFacts, extractSelfFacts } from './consolidation_parse.js';
import { collectReviewedFacts, collectSelfFacts } from './consolidation_facts.js';
export async function extractCardBackfillWindow(input) {
    const ta = input.pronoun ?? 'Ta';
    const system = consolidationSystem(ta, { purpose: 'card_backfill' });
    const view = renderScript(input.turns, [], ta);
    const prompt = {
        system,
        sent: '',
    };
    if (input.turns.length === 0)
        return { ok: true, facts: [], selfFacts: [], prompt };
    const model = await runConsolidationModel({
        infer: input.infer,
        ...(input.scope === undefined ? {} : { scope: input.scope }),
        turns: input.turns,
        system,
        blocks: [block('consolidate.dialogue', `下面这段历史对话里，标「我」的是我说的话，标「${ta}」的是${ta}说的：\n\n【对话】\n${view.text}`)],
    });
    const sentPrompt = { system: model.system, sent: model.user };
    input.onPrompt?.(sentPrompt);
    if (!model.ok) {
        return { ok: false, failure: model.failure, reason: model.reason, prompt: sentPrompt };
    }
    const facts = await collectReviewedFacts(extractFacts(model.text) ?? [], input.turns, input.who ?? DEFAULT_WHO, input.factGuard, ta);
    const selfFacts = collectSelfFacts(extractSelfFacts(model.text) ?? [], input.turns);
    return { ok: true, facts, selfFacts, prompt: sentPrompt };
}
