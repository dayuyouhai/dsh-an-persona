import { summarizePipelineResult } from './controller/pipeline.js';
import { profileIdentityLine } from './memory/presets.js';
import { profileCompositionLine, profileSummary } from './memory/persona_compile.js';
import { EVOLVE_NOTICE, formatRecall, personaStateText } from './commands/persona.js';
import { registerPersonaCommand } from './commands/register.js';
export function registerCommands(deps) {
    const { pipeline, consolidation, lookup, persona, objective, subjective, tracer, drift, config } = deps;
    return registerPersonaCommand(deps.ctx, {
        version: deps.version,
        feed: async (text, mentions) => {
            const result = await pipeline.feed({ text, mentions, trigger: 'command' });
            await consolidation.maybeRun();
            return summarizePipelineResult(result);
        },
        recall: (query) => formatRecall(lookup({ query, scope: 'chat', limit: 5 })) || '（没有查到相关的记忆）',
        state: () => personaStateText({
            version: persona.version(),
            active: config.persona.active,
            identity: profileIdentityLine(persona.profile()),
            composition: profileCompositionLine(persona.profile()),
            objective: objective.count(),
            subjectiveKeys: subjective.keyCount(),
            fsm: pipeline.state(),
            recentSpeaks: pipeline.recentSpeaks().length,
            trace: tracer.stats(),
            growth: persona.growthList(),
        }),
        profile: () => profileSummary(persona.profile()),
        set: persona.setField,
        evolve: async () => EVOLVE_NOTICE,
        drift: () => drift.check({ lastAt: consolidation.lastAt, maybeRun: async () => { await consolidation.maybeRun(); } }),
        merge: async () => {
            const result = await consolidation.mergeJudgments();
            if (result.merged > 0) {
                return `并掉 ${result.merged} 条，涉及 ${result.groups} 组：被并的留在来路，确认次数与原话都记到留下的那条上。`;
            }
            if (result.groups > 0)
                return `这 ${result.groups} 组已经并过了，没有新的可并条目。`;
            return `没有可并的：${result.reason === 'judgments<2' ? '当前的判断还不够两条。' : result.reason === 'no-llm' ? '现在没有可用的模型。' : '判断里没有同一件事的两种说法。'}`;
        },
        rollback: persona.rollback,
        note: deps.note,
    });
}
