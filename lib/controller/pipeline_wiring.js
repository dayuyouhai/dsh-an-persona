import { dispositionEffect } from '../memory/disposition.js';
import { OWNER_SCOPE } from '../core/scope.js';
import { createPipeline } from './pipeline.js';
export function pipelineDeps(deps) {
    const scope = deps.scope ?? OWNER_SCOPE;
    const owner = scope === OWNER_SCOPE;
    const effect = () => dispositionEffect(deps.persona.disposition());
    return {
        tracer: deps.tracer,
        bus: deps.bus,
        objective: deps.objective,
        subjective: deps.subjective,
        lookup: deps.lookup,
        ...(deps.pickupFiles === undefined ? {} : { pickupFiles: deps.pickupFiles }),
        ...(deps.autoRecall === undefined ? {} : { autoRecall: deps.autoRecall }),
        ...(deps.recallUsage === undefined ? {} : { recallUsage: deps.recallUsage }),
        ...(owner && deps.onOwnerRecall !== undefined ? { onOwnerRecall: deps.onOwnerRecall } : {}),
        ...(deps.ownWords === undefined ? {} : { ownWords: deps.ownWords }),
        ...(deps.learn === undefined ? {} : { learn: deps.learn }),
        ...(owner && deps.search !== undefined ? { search: deps.search } : {}),
        reasoner: deps.reasoner,
        ...(deps.scope === undefined ? {} : { scope: deps.scope }),
        reasonerName: deps.reasonerName,
        guards: deps.guards,
        active: deps.active,
        peripheral: deps.persona.peripheral,
        lookupRounds: () => effect().lookupRounds,
        ...(deps.lookupCeil === undefined ? {} : { lookupCeil: deps.lookupCeil }),
        brief: deps.brief,
        ...(deps.constitution === undefined ? {} : { constitution: deps.constitution }),
        personNote: (focus) => deps.people.personNote(scope, focus),
        ...(owner
            ? {
                todos: deps.people.todos,
                settleTodos: deps.people.closeByIds,
                confirmTodos: deps.people.confirmByIds,
                askTodos: deps.people.markAskedByIds,
                setDueTodos: deps.people.setDueByIds,
                draftTodos: deps.people.proposeDrafts,
                rescheduleRemind: deps.rescheduleRemind,
                settleReminded: () => deps.people.settleReminded(),
                mind: (candidate, basedOn, sourceId) => deps.mind.capture(candidate, basedOn, sourceId),
                mindSpokenById: (id) => deps.mind.markSpokenById(id),
                mark: deps.mark,
                mindSpoken: (messages) => {
                    deps.mind.markSpoken(messages);
                    deps.people.noteCalls(messages.join(''));
                },
                noteSelfCalls: (text) => deps.people.noteSelfCalls?.(text) ?? 0,
                ...(deps.factGate === undefined ? {} : { factGate: deps.factGate }),
                identity: deps.claimIdentity,
            }
            : {
                todos: () => [],
                settleTodos: () => 0,
                confirmTodos: () => 0,
                askTodos: () => 0,
                setDueTodos: () => 0,
                draftTodos: () => 0,
                rescheduleRemind: () => undefined,
                settleReminded: () => 0,
                mind: () => undefined,
                mindSpokenById: () => undefined,
                mark: () => undefined,
                mindSpoken: () => undefined,
                noteSelfCalls: () => 0,
                identity: () => undefined,
            }),
        history: deps.history,
        ...(deps.lastUserAt === undefined ? {} : { lastUserAt: deps.lastUserAt }),
        ...(deps.carried === undefined ? {} : { carried: deps.carried }),
        ...(deps.turnCommit === undefined ? {} : { turnCommit: deps.turnCommit }),
        ...(deps.dayDigest === undefined ? {} : { dayDigest: deps.dayDigest }),
        ...(deps.actions === undefined ? {} : { actions: deps.actions }),
        ...(deps.runAction === undefined ? {} : { runAction: deps.runAction }),
        ...(deps.receipt === undefined ? {} : { receipt: deps.receipt }),
        ...(deps.saveReceipt === undefined ? {} : { saveReceipt: deps.saveReceipt }),
        ...(owner && deps.selfStats !== undefined ? { selfStats: deps.selfStats } : {}),
        ...(owner && deps.lifeToday !== undefined ? { lifeToday: deps.lifeToday } : {}),
        ...(owner && deps.lifeState !== undefined ? { lifeState: deps.lifeState } : {}),
        ...(owner && deps.applyLifeState !== undefined ? { applyLifeState: deps.applyLifeState } : {}),
        ...(owner && deps.applyPlans !== undefined ? { applyPlans: deps.applyPlans } : {}),
        ...(owner && deps.worldBeat !== undefined ? { worldBeat: deps.worldBeat } : {}),
    };
}
export function createPipelineWiring(deps) {
    return createPipeline(pipelineDeps(deps));
}
