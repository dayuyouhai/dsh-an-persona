import type { PromptAttachment } from '../core/attachment.js';
import type { SubpluginActionContext } from '../core/subplugin.js';
import type { FileRowLike, LookupScopeName } from '../memory/lookup_kernel.js';
import type { MemoryHit } from '../memory/lookup_hit.js';
import type { ContextPlan } from '../memory/context_plan.js';
import type { EvidencePack } from '../memory/evidence_pack.js';
import type { FsmConfig, FsmState } from '../behavior/fsm.js';
import type { EventBus } from '../core/event_bus.js';
import type { ExecutionPlan } from '../behavior/executor.js';
import type { Guard, GuardVerdict } from '../behavior/guards/base.js';
import type { Reasoner } from '../llm/client.js';
import type { TurnRecordDraft } from '../memory/turn_commit.js';
import type { HistoryTurn, IdentityClaim, MindCandidate } from '../llm/contract.js';
import type { ObjectiveLog } from '../memory/objective.js';
import type { SubjectiveLog } from '../memory/subjective.js';
import type { Tracer } from '../tracing/tracer.js';
import type { TriggerSource } from '../core/mode.js';
import type { AutoRecallInput, AutoRecallResult } from './auto_recall.js';
import type { TurnReceipt } from './receipt.js';
import type { ActionRun } from '../kernel/contracts/actions.js';
import type { TodoRef } from '../memory/people_todo.js';
import type { StoredFile } from '../memory/attachment_files.js';
import type { LearnApi } from '../core/learn.js';
import type { SelfStats } from '../memory/self_stats.js';
import type { OwnWordReport } from '../memory/own_words.js';
import type { LearnRuntime } from './learn_runtime.js';
import type { TriageIntent } from '../core/life_triage.js';
import type { LifePatch } from '../core/life_state.js';
import type { LifeStateApplyContext } from './life_state_runtime.js';
import type { ReplyDecision } from '../behavior/reply_mood.js';
import type { SearchOnceResult, WebPack } from '../core/search_types.js';
export interface FeedInput {
    text: string;
    attachments?: PromptAttachment[];
    files?: StoredFile[];
    mentions?: boolean;
    fromSelf?: boolean;
    trigger?: TriggerSource;
    sessionId?: string;
    from?: string;
    wake?: boolean;
    ordinary?: boolean;
    wakeContext?: string[];
    lifeInScene?: boolean;
    thinkOnly?: 'imagine' | 'triage';
    inner?: boolean;
    momentSources?: string[];
    factSources?: ReadonlyArray<{
        id: string;
        text: string;
    }>;
    factEvidence?: string[];
    allowMind?: boolean;
    deferCommit?: boolean;
}
export declare const WAKE_TEXT = "\uFF08\u6211\u81EA\u5DF1\u8D77\u7684\u5934\u3002\uFF09";
export interface PipelineResult {
    traceId?: string;
    passed: boolean;
    gatingRule: string;
    fsm: FsmState;
    plan: ExecutionPlan;
    rejections: GuardVerdict[];
    objectiveIds: string[];
    subjectiveKey?: string;
    why?: string;
    failure?: boolean;
    commitTurn?: (chatIds?: string[]) => void;
    triage?: TriageIntent;
    mindWritten?: boolean;
    mindText?: string;
    source?: string;
    messages?: number;
    reply?: ReplyDecision;
}
export interface FactGateInput {
    messages: string[];
    source?: string;
    sources: ReadonlyArray<{
        id: string;
        text: string;
    }>;
    evidence: ReadonlyArray<string>;
}
export interface FactGateResult {
    ok: boolean;
    reason?: string;
}
export declare const DEFAULT_LOOKUP_ROUNDS = 3;
export declare const STOP_HINTS: {
    readonly duplicate: "（这一条刚才查过了，结果在上面。别再重复查，用上面的内容回答；没有就直说没查到。）";
    readonly satisfied: "（这一段已经整段给全了：日段、会话和原话都在上面。直接用，不要换词再查。）";
    readonly miss: "（这个时间窗/主题已经查过，没有记录。直接说没找到，不要换词再查。）";
    readonly empty: "（连续几次都没查到记录。别再换词查了，用上面查到的东西回答；没有就直说没找到。）";
    readonly ceiling: "（查询次数到上限了，这一轮到此为止。用上面查到的东西直接回答；没查到就直说没找到，别沉默。）";
    readonly ceilingFinal: "（查询次数已经用完了，这次不能再查。现在必须开口回一句：把你查到的东西说清楚；没查到就直说「这几次没翻到」，不能只回一句「我去查」。）";
};
export interface SearchPort {
    searchOnce(query: string): Promise<SearchOnceResult>;
}
export interface DirectSearchResult {
    lastSearch?: SearchOnceResult;
    webPack?: WebPack;
    note?: string;
}
export interface PipelineDeps {
    tracer: Tracer;
    bus: EventBus;
    objective: ObjectiveLog;
    subjective: SubjectiveLog;
    lookup?: (request: {
        ids?: string[];
        query?: string;
        scope?: LookupScopeName;
        onFiles?: (rows: FileRowLike[]) => void;
    }) => Promise<MemoryHit[]>;
    lookupPack?: (plan: ContextPlan) => Promise<EvidencePack>;
    lookupMax?: () => number;
    pickupFiles?: (rows: FileRowLike[]) => Promise<PromptAttachment[]>;
    autoRecall?: (input: AutoRecallInput) => Promise<AutoRecallResult>;
    recallUsage?: (surfaced: string[], used: string[] | undefined) => void;
    onOwnerRecall?: (input: {
        query: string;
        at: string;
        evidence: EvidencePack;
    }) => void;
    ownWords?: (text: string) => OwnWordReport;
    actions?: () => Array<{
        name: string;
        description: string;
        parameters?: Record<string, string>;
    }>;
    runAction?: (name: string, args: Record<string, unknown>, context: SubpluginActionContext) => Promise<ActionRun>;
    reasoner: Reasoner;
    scope?: string;
    reasonerName?: () => string;
    guards: Guard[];
    active: () => boolean;
    peripheral: () => Record<string, number>;
    brief: (inner?: boolean) => string;
    constitution?: () => string;
    selfStats?: () => SelfStats;
    lifeToday?: () => string[];
    lifeState?: () => string[];
    applyLifeState?: (patches: LifePatch[], context: LifeStateApplyContext) => void;
    applyPlans?: (ops: import('../core/life_plan.js').LifePlanOp[], at?: number) => void;
    worldBeat?: (beat: {
        world?: unknown;
        island?: unknown;
    }) => void;
    personNote?: (focus?: string) => string[];
    mind?: (candidate: MindCandidate, basedOn: string[], sourceId?: string) => string | undefined;
    mark?: (title: string, basedOn: string[]) => void;
    todos?: () => TodoRef[];
    settleTodos?: (ids: string[]) => number;
    confirmTodos?: (ids: string[]) => number;
    askTodos?: (ids: string[]) => number;
    setDueTodos?: (entries: Array<{
        id: string;
        at: string;
    }>) => number;
    draftTodos?: (entries: Array<{
        text: string;
        at?: string;
        why?: string;
        quote?: string;
        action?: string;
        done?: string;
    }>) => number;
    rescheduleRemind?: () => void;
    settleReminded?: () => number;
    identity?: (claim: IdentityClaim) => void;
    mindSpoken?: (messages: string[]) => void;
    noteSelfCalls?: (said: string) => number;
    factGate?: (input: FactGateInput) => Promise<FactGateResult>;
    mindSpokenById?: (id: string) => void;
    learn?: LearnRuntime;
    search?: SearchPort;
    lookupRounds?: () => number;
    lookupCeil?: () => number;
    receipt?: () => string[];
    saveReceipt?: (receipt: TurnReceipt) => void;
    carried?: () => string[];
    turnCommit?: (input: {
        at: string;
        record?: TurnRecordDraft;
        reply: string[];
        chatIds?: string[];
    }) => void;
    dayDigest?: () => string[];
    todayTimeline?: (before?: string) => string[];
    history?: () => HistoryTurn[];
    lastUserAt?: (before?: string) => string | undefined;
    replyMood?: (input: {
        text: string;
        scope: string;
        mentions: boolean;
    }) => ReplyDecision;
    fsmConfig?: FsmConfig;
    now?: () => number;
}
export interface FeedHooks {
    onMessage?: (text: string, index: number) => void;
}
export interface Pipeline {
    feed(input: FeedInput, hooks?: FeedHooks): Promise<PipelineResult>;
    state(): FsmState;
    recentSpeaks(): number[];
    reset(): void;
    learn: LearnApi;
}
