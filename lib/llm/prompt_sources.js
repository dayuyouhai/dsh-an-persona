const EXACT = {
    'persona.self': 'src/llm/constitution.ts',
    'person.known': 'src/memory/persona_compile.ts',
    'self.now': 'src/llm/dynamics.ts',
    'kernel.output.rule': 'src/llm/prompt.ts',
    'kernel.output.shape': 'src/llm/prompt.ts',
    'kernel.output.example': 'src/llm/prompt.ts',
    'kernel.hands': 'src/llm/prompt.ts',
    'kernel.lookup.shape': 'src/llm/prompt.ts',
    'kernel.lookup.catalog': 'src/core/capability_table.ts',
    'kernel.say.lexicon': 'src/core/emoji_lexicon.ts',
    'kernel.output.no-tool': 'src/core/capability_entries_self.ts',
    'kernel.output.json': 'src/core/capability_entries_self.ts',
    'kernel.triage.capability': 'src/core/capability_entries_self.ts',
    'kernel.triage.json': 'src/core/capability_entries_self.ts',
};
const PREFIX = [
    ['kernel.triage.', 'src/llm/prompt.ts'],
    ['kernel.lookup.', 'src/core/capability_entries_lookup.ts'],
    ['kernel.', 'src/core/capability_entries_self.ts'],
    ['chat.', 'src/llm/messages.ts'],
    ['consolidate.', 'src/controller/consolidation_run.ts'],
    ['reconcile.', 'src/controller/consolidation_reconcile.ts'],
    ['diary.', 'src/modules/diary/daily_diary_writer.ts'],
    ['day.', 'src/modules/diary/day_summary_writer.ts'],
    ['mind.evolve.', 'src/controller/mind_evolve_prompt.ts'],
    ['learn_plan.', 'src/modules/knowledge/learn_auto_plan.ts'],
    ['learn_pick.', 'src/controller/learn_local_pick.ts'],
    ['learn_digest.', 'src/controller/learn_digest.ts'],
    ['learn.', 'src/controller/learn_prompt.ts'],
    ['search.', 'src/controller/learn_search.ts'],
    ['caption.', 'src/llm/describe_image.ts'],
    ['upkeep.', 'src/controller/people_upkeep.ts'],
    ['tic.', 'src/controller/tic_distill.ts'],
    ['repair.', 'src/llm/output_repair.ts'],
];
export const UNKNOWN_SOURCE = '（未登记来源）';
export function promptSource(id) {
    const exact = EXACT[id];
    if (exact !== undefined)
        return exact;
    for (const [prefix, source] of PREFIX) {
        if (id.startsWith(prefix))
            return source;
    }
    return UNKNOWN_SOURCE;
}
