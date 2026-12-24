import { EVENTS } from '../core/events.js';
import { OWNER_SCOPE } from '../core/scope.js';
import { decide } from '../behavior/gating.js';
import { DEFAULT_FSM_CONFIG, transition } from '../behavior/fsm.js';
import { runGuards } from '../behavior/guard_chain.js';
import { planExecution } from '../behavior/executor.js';
import { planTodoWrites } from '../memory/people_todo.js';
import { applyTodoWrites } from './todo_writes.js';
import { applyOutboundReceipt } from './outbound_receipt.js';
import { shapeSegments } from '../llm/bubbles.js';
import { WAKE_TEXT } from './pipeline_types.js';
import { autoRecallTrace, emptyAutoRecall } from './auto_recall.js';
import { resolveUsedRefs } from '../llm/used_refs.js';
import { lastMeaningfulUserText } from './history.js';
import { runLookupLoop } from './pipeline_lookup.js';
import { gateReply } from './pipeline_reply_gate.js';
import { applyLifePatches } from './pipeline_life.js';
import { applyMomentFactGate } from './pipeline_fact.js';
import { mindSourceOf } from './mind_source.js';
import { EMPTY_LEARN_API } from './learn_runtime.js';
export function summarizePipelineResult(result) {
    const head = `链路 ${result.traceId ?? '—'} · 门控 ${result.gatingRule} · FSM ${result.fsm} · ${result.plan.kind}`;
    if (result.plan.kind === 'speak') {
        return `${head}\n${result.plan.segments.map((segment, index) => `${index + 1}. ${segment}`).join('\n')}`;
    }
    const why = result.plan.reason ?? (result.passed ? 'silent' : 'gating-rejected');
    return `${head}（${why}）`;
}
const SILENT_PLAN = {
    kind: 'silent',
    segments: [],
    totalChars: 0,
};
export function createPipeline(deps) {
    let fsm = 'idle';
    let recentSpeaks = [];
    const now = deps.now ?? (() => Date.now());
    const finish = (draft, result) => {
        const record = deps.tracer.commit(draft);
        deps.bus.emit(EVENTS.loopTicked, { id: draft.id, trigger: draft.trigger, passed: result.passed });
        return { ...result, traceId: record?.id };
    };
    return {
        state: () => fsm,
        recentSpeaks: () => [...recentSpeaks],
        learn: deps.learn ?? EMPTY_LEARN_API,
        reset: () => {
            fsm = 'idle';
            recentSpeaks = [];
        },
        async feed(input, hooks) {
            const trigger = input.trigger ?? 'message';
            const ownerLine = (deps.scope ?? OWNER_SCOPE) === OWNER_SCOPE;
            const draft = deps.tracer.begin(trigger, input.sessionId);
            let pendingTurn;
            let turnCommitted = false;
            const commitTurn = (chatIds) => {
                if (turnCommitted || pendingTurn === undefined)
                    return;
                turnCommitted = true;
                try {
                    deps.turnCommit?.({
                        ...pendingTurn,
                        ...(chatIds === undefined || chatIds.length === 0 ? {} : { chatIds }),
                    });
                }
                catch {
                }
            };
            const waking = input.wake === true;
            const ordinary = input.ordinary === true;
            const triage = input.thinkOnly === 'triage';
            const imagining = input.thinkOnly === 'imagine';
            const thinking = triage || imagining;
            const text = waking ? WAKE_TEXT : input.text.trim();
            const gating = decide({ text, mentions: input.mentions ?? false, fromSelf: input.fromSelf ?? false, wake: waking }, { active: deps.active() });
            draft.gating = { passed: gating.passed, rule: gating.rule, ...(gating.reason === undefined ? {} : { reason: gating.reason }) };
            deps.bus.emit(EVENTS.gatingDecided, { rule: gating.rule, passed: gating.passed });
            if (!gating.passed) {
                const record = waking ? undefined : deps.objective.append({
                    kind: 'message-observed',
                    text,
                    source: trigger,
                    meta: { gating: gating.rule, silenced: true },
                });
                draft.action = { kind: 'silent' };
                return finish(draft, {
                    passed: false,
                    gatingRule: gating.rule,
                    fsm,
                    plan: SILENT_PLAN,
                    rejections: [],
                    objectiveIds: record === undefined ? [] : [record.id],
                });
            }
            const before = fsm, moved = transition(before, gating.rule === 'mention' ? { type: 'mention' } : { type: 'wake' }, deps.fsmConfig ?? DEFAULT_FSM_CONFIG);
            fsm = moved.state;
            draft.fsm = { from: before, to: fsm, rule: moved.rule };
            const skipped = gateReply({ deps, text, trigger, gating, fsm, waking, mentions: input.mentions ?? false, draft, silentPlan: SILENT_PLAN, finish });
            if (skipped !== undefined)
                return skipped;
            let frozenGuardCtx;
            const guardCtx = () => {
                if (frozenGuardCtx === undefined) {
                    frozenGuardCtx = {
                        state: fsm,
                        active: deps.active(),
                        peripheral: deps.peripheral(),
                        now: now(),
                        recentSpeaks,
                        trigger,
                    };
                }
                return frozenGuardCtx;
            };
            const preflight = thinking
                ? undefined
                : runGuards({ kind: 'speak', segments: ['…'], chars: 1 }, guardCtx(), deps.guards);
            if (preflight !== undefined && !preflight.allowed) {
                draft.guards = preflight.verdicts.map((verdict) => ({
                    name: verdict.name,
                    verdict: verdict.verdict,
                    ...(verdict.reason === undefined ? {} : { reason: verdict.reason }),
                }));
                draft.action = { kind: 'silent' };
                const record = waking ? undefined : deps.objective.append({
                    kind: 'message-observed',
                    text,
                    source: trigger,
                    meta: { gating: gating.rule, silenced: preflight.rejections[0]?.reason ?? 'rejected' },
                });
                return finish(draft, {
                    passed: true,
                    gatingRule: gating.rule,
                    fsm,
                    plan: { ...SILENT_PLAN, reason: preflight.rejections[0]?.reason ?? 'rejected' },
                    rejections: preflight.rejections,
                    objectiveIds: record === undefined ? [] : [record.id],
                });
            }
            let autoRecall;
            const historyForRecall = ordinary || (trigger === 'message' && !waking)
                ? deps.history?.() ?? []
                : [];
            const recallSeed = ordinary ? lastMeaningfulUserText(historyForRecall) : text;
            if (deps.autoRecall !== undefined &&
                recallSeed !== undefined && recallSeed.trim() !== '' &&
                (ordinary || (trigger === 'message' && !waking))) {
                const firstAt = historyForRecall.find((turn) => turn.at !== undefined && turn.at !== '')?.at;
                try {
                    autoRecall = await deps.autoRecall({
                        text: recallSeed,
                        ...(firstAt === undefined ? {} : { before: firstAt }),
                        history: historyForRecall,
                    });
                }
                catch (error) {
                    autoRecall = emptyAutoRecall(error instanceof Error ? error.message : String(error));
                }
                draft.recall = autoRecallTrace(autoRecall ?? emptyAutoRecall());
            }
            if (ownerLine && !ordinary && !waking && trigger === 'message' && autoRecall !== undefined && recallSeed !== undefined && recallSeed.trim() !== '' && deps.onOwnerRecall !== undefined)
                deps.onOwnerRecall({ query: recallSeed, at: new Date(now()).toISOString(), evidence: autoRecall.evidence });
            const startedAt = Date.now();
            const scene = waking ? input.wakeContext ?? [] : [];
            const loop = await runLookupLoop({
                deps, text, trigger, fsm, scene, lifeInScene: waking && input.lifeInScene === true, now, hooks, turnId: draft.id, inner: input.inner === true,
                ...(triage ? { triage: true } : {}),
                ...(input.momentSources === undefined ? {} : { momentSources: input.momentSources }),
                ...(input.from === undefined ? {} : { from: input.from }),
                attachments: input.attachments,
                ...(autoRecall === undefined ? {} : { evidence: autoRecall.evidence }),
                ...(deps.ownWords === undefined || ordinary || waking || trigger !== 'message'
                    ? {}
                    : { ownWords: deps.ownWords(text) }),
                carried: deps.carried?.(), dayDigest: deps.dayDigest?.(),
                ...(autoRecall === undefined ? {} : { sessionLearn: autoRecall.sessionLearn }),
            });
            const { parsed, leadingMessages, bareWord, historyTurns, todos } = loop;
            const surfaced = [...loop.lookupHandles, ...(autoRecall?.evidence?.items ?? []).map((item) => item.hit.handle ?? '').filter((handle) => handle !== ''), ...(loop.webPack?.items ?? []).map((item) => item.handle)];
            deps.recallUsage?.(surfaced, resolveUsedRefs(parsed?.ok === true ? parsed.parsed.used : undefined, surfaced));
            const problem = deps.reasoner.problem?.();
            const reason = loop.error ?? problem;
            if (reason !== undefined && reason !== '')
                draft.error = { where: 'pipeline/reasoner', message: reason };
            const outcome = problem?.startsWith('timeout-') === true
                ? 'timeout'
                : (problem !== undefined && problem !== '') || loop.error !== undefined ? 'invalid' : 'ok';
            if (parsed === undefined || !parsed.ok) {
                draft.llm = {
                    ms: Date.now() - startedAt,
                    attempts: 1,
                    outcome: 'invalid',
                    implementation: deps.reasonerName?.(),
                    note: deps.reasoner.problem?.(),
                    history: historyTurns,
                    ...(deps.reasoner.last?.() ?? {}),
                };
                if (parsed !== undefined && !parsed.ok) {
                    draft.error = { where: 'pipeline/parse', message: parsed.error };
                }
                draft.action = { kind: 'silent' };
                const record = deps.objective.append({
                    kind: 'message-observed',
                    text,
                    source: trigger,
                    meta: { degraded: 'invalid-output' },
                });
                return finish(draft, {
                    passed: true,
                    gatingRule: gating.rule,
                    fsm,
                    plan: { ...SILENT_PLAN, reason: reason !== undefined && reason !== '' ? reason : 'invalid-output' },
                    rejections: [],
                    objectiveIds: [record.id],
                    failure: true,
                });
            }
            draft.llm = {
                ms: Date.now() - startedAt,
                attempts: 1,
                outcome,
                implementation: deps.reasonerName?.(),
                note: problem,
                history: historyTurns,
                ...(deps.reasoner.last?.() ?? {}),
                ...(parsed.parsed.why === undefined ? {} : { why: parsed.parsed.why }),
            };
            let momentSource;
            if (input.momentSources !== undefined) {
                const claimed = parsed.parsed.source;
                momentSource = claimed !== undefined && input.momentSources.includes(claimed) ? claimed : undefined;
                if (parsed.parsed.kind === 'speak')
                    parsed.parsed.messages = parsed.parsed.messages.slice(0, 2);
            }
            const segments = shapeSegments([
                ...leadingMessages,
                ...(parsed.parsed.kind === 'speak' ? parsed.parsed.messages : []),
            ]);
            const action = {
                kind: segments.length > 0 ? 'speak' : 'silent',
                segments,
                chars: segments.reduce((sum, message) => sum + message.length, 0),
            };
            const said = action.segments.join('');
            if (thinking) {
                action.kind = 'silent';
                action.segments = [];
                action.chars = 0;
            }
            let thoughtForThink = parsed.parsed.mind;
            if (thinking && thoughtForThink === undefined && said.trim() !== '') {
                if (!triage) {
                    thoughtForThink = {
                        kind: 'imagine',
                        text: said,
                        why: '天马行空：由旧念头展开的联想',
                        seed: '想象场景的两条种子',
                        weight: 3,
                        grounded: false,
                    };
                }
            }
            const guardResult = runGuards(action, guardCtx(), deps.guards);
            draft.guards = guardResult.verdicts.map((verdict) => ({
                name: verdict.name,
                verdict: verdict.verdict,
                ...(verdict.reason === undefined ? {} : { reason: verdict.reason }),
            }));
            let plan = guardResult.allowed
                ? planExecution(action)
                : { ...SILENT_PLAN, reason: guardResult.rejections[0]?.reason ?? 'rejected' };
            draft.action = { kind: plan.kind, segments: plan.segments.length, chars: plan.totalChars };
            const checked = await applyMomentFactGate({
                plan,
                action,
                momentSource,
                feed: input,
                gate: deps.factGate,
            });
            plan = checked.plan;
            action.kind = checked.action.kind;
            action.segments = checked.action.segments;
            action.chars = checked.action.chars;
            draft.action = { kind: plan.kind, segments: plan.segments.length, chars: plan.totalChars };
            if (checked.rejection !== undefined)
                guardResult.rejections.push(checked.rejection);
            const objectiveIds = [];
            if (!waking) {
                const observed = deps.objective.append({
                    kind: 'message-observed',
                    text: bareWord ? '[控制词]' : text,
                    source: trigger,
                    meta: { gating: gating.rule, action: plan.kind },
                });
                objectiveIds.push(observed.id);
            }
            let todoReports = [];
            if (!waking) {
                const writes = planTodoWrites(todos, {
                    ...(parsed.parsed.settle === undefined ? {} : { settle: parsed.parsed.settle }),
                    ...(parsed.parsed.confirm === undefined ? {} : { confirm: parsed.parsed.confirm }),
                    ...(parsed.parsed.ask === undefined ? {} : { ask: parsed.parsed.ask }),
                    ...(parsed.parsed.remind === undefined ? {} : { remind: parsed.parsed.remind }),
                    ...(parsed.parsed.commitment === undefined ? {} : { commitment: parsed.parsed.commitment }),
                });
                todoReports = applyTodoWrites({
                    note: (text, meta) => {
                        const record = deps.objective.append({ kind: 'note', text, source: trigger, meta });
                        objectiveIds.push(record.id);
                    },
                    settleTodos: deps.settleTodos,
                    confirmTodos: deps.confirmTodos,
                    askTodos: deps.askTodos,
                    setDueTodos: deps.setDueTodos,
                    draftTodos: deps.draftTodos,
                }, writes);
                if (writes.remind.length > 0 || writes.confirm.length > 0)
                    deps.rescheduleRemind?.();
                deps.settleReminded?.();
            }
            let mindWritten = false;
            let mindText;
            let mindId;
            let mindKind;
            let markWritten = false;
            try {
                const silentWake = waking && !ordinary && plan.kind !== 'speak' && !thinking;
                const mindForTurn = thinking
                    ? thoughtForThink
                    : (input.allowMind === false ? undefined : parsed.parsed.mind);
                if (!silentWake && !triage && mindForTurn !== undefined && deps.mind !== undefined) {
                    mindId = deps.mind(mindForTurn, objectiveIds, mindSourceOf(momentSource));
                    if (mindId !== undefined) {
                        mindWritten = true;
                        mindText = mindForTurn.text;
                        mindKind = mindForTurn.kind;
                    }
                }
                if (!triage && !waking && parsed.parsed.mark !== undefined && deps.mark !== undefined) {
                    deps.mark(parsed.parsed.mark, objectiveIds);
                    markWritten = true;
                }
                if (!triage && parsed.parsed.identity !== undefined)
                    deps.identity?.(parsed.parsed.identity);
                if (!thinking && !waking && ownerLine && input.fromSelf !== true)
                    deps.noteSelfCalls?.(text);
                if (!triage && deps.turnCommit !== undefined) {
                    pendingTurn = { at: new Date(now()).toISOString(), ...(parsed.parsed.record === undefined ? {} : { record: parsed.parsed.record }), reply: plan.segments };
                    if (input.deferCommit !== true) {
                        turnCommitted = true;
                        deps.turnCommit(pendingTurn);
                    }
                }
                if (!triage && !waking && parsed.parsed.learn !== undefined && parsed.parsed.kind !== 'search' && (parsed.parsed.learn.source !== 'search' || loop.lastSearch?.ok === true))
                    deps.learn?.queue({ intent: parsed.parsed.learn, ...(input.files === undefined ? {} : { files: input.files }), ...(loop.lastSearch?.ok === true ? { searchOutcome: loop.lastSearch.outcome } : {}) });
            }
            catch (error) {
                draft.error = { where: 'pipeline/memory-write', message: error instanceof Error ? error.message : String(error) };
            }
            let subjectiveKey;
            let experienceCount = 0;
            if (ownerLine && !triage && parsed.parsed.experience !== undefined) {
                const writes = Array.isArray(parsed.parsed.experience)
                    ? parsed.parsed.experience
                    : [parsed.parsed.experience];
                for (const write of writes) {
                    const written = deps.subjective.put({
                        key: write.key,
                        value: write.value,
                        confidence: write.confidence,
                        basedOn: objectiveIds,
                    });
                    experienceCount += 1;
                    if (written !== undefined)
                        subjectiveKey = written.key;
                }
            }
            const currentImages = (input.attachments ?? []).filter((attachment) => attachment.kind === 'image').length;
            const outbound = applyOutboundReceipt({
                action,
                plan,
                allowed: guardResult.allowed,
                heldStart: hooks?.onMessage === undefined ? 0 : loop.delivered.length,
                turnId: draft.id,
                at: now(),
                lookup: loop.lookup,
                todos: todoReports,
                actions: loop.actions,
                mind: mindWritten,
                mark: markWritten,
                experience: experienceCount,
                images: currentImages,
                admitted: currentImages,
                ...(hooks?.onMessage === undefined ? {} : { onMessage: hooks.onMessage }),
                ...(deps.saveReceipt === undefined ? {} : { saveReceipt: deps.saveReceipt }),
            });
            plan = outbound.plan;
            if (ownerLine && !triage) {
                const lifeError = applyLifePatches(deps, parsed.parsed, {
                    userText: waking ? '' : text,
                    finalSegments: plan.segments,
                    planKind: plan.kind,
                });
                if (lifeError !== undefined)
                    draft.error = { where: 'pipeline/life-state', message: lifeError };
            }
            if (plan.kind === 'speak') {
                const taken = deps.objective.append({
                    kind: 'action-taken',
                    text: plan.segments.join(' '),
                    source: trigger,
                    meta: { segments: plan.segments.length, chars: plan.totalChars, turnId: draft.id },
                });
                objectiveIds.push(taken.id);
                recentSpeaks = [...recentSpeaks, now()].slice(-20);
                try {
                    deps.mindSpoken?.(plan.segments);
                }
                catch (error) {
                    draft.error = { where: 'pipeline/mind-spoken', message: error instanceof Error ? error.message : String(error) };
                }
                if (waking
                    && typeof mindId === 'string'
                    && (mindKind === 'thread' || mindKind === 'stance')) {
                    try {
                        deps.mindSpokenById?.(mindId);
                    }
                    catch (error) {
                        draft.error = { where: 'pipeline/mind-spoken-by-id', message: error instanceof Error ? error.message : String(error) };
                    }
                }
            }
            draft.action = { kind: plan.kind, segments: plan.segments.length, chars: plan.totalChars };
            draft.memory = {
                ...(objectiveIds.length === 0 ? {} : { appended: objectiveIds }),
            };
            deps.bus.emit(EVENTS.memoryAppended, { ids: objectiveIds });
            return finish(draft, {
                passed: true,
                gatingRule: gating.rule,
                fsm,
                plan,
                rejections: guardResult.rejections,
                objectiveIds,
                ...(subjectiveKey === undefined ? {} : { subjectiveKey }),
                ...(parsed.parsed.why === undefined ? {} : { why: parsed.parsed.why }),
                ...(triage && parsed.parsed.triage !== undefined ? { triage: parsed.parsed.triage } : {}),
                mindWritten,
                ...(mindText === undefined ? {} : { mindText }),
                ...(plan.kind === 'speak' && momentSource !== undefined ? { source: momentSource } : {}),
                ...(input.deferCommit === true ? { commitTurn } : {}),
                messages: plan.kind === 'speak' ? plan.segments.length : 0,
                ...(outcome !== 'ok' || loop.error !== undefined ? { failure: true } : {}),
            });
        },
    };
}
