import { parseAction } from '../llm/action_parser.js';
import { type PromptAttachment } from '../core/attachment.js';
import type { FsmState } from '../behavior/fsm.js';
import { type TodoRef } from '../memory/people_todo.js';
import type { ActionReceipt } from './receipt.js';
import type { TraceTrigger } from '../tracing/tracer.js';
import { type FeedHooks, type PipelineDeps } from './pipeline_types.js';
import { type EvidencePack } from '../memory/evidence_pack.js';
import type { OwnWordReport } from '../memory/own_words.js';
import type { SessionLearnItem } from '../memory/session_learn.js';
import type { SearchOnceResult, WebPack } from '../core/search_types.js';
export interface LookupLoopInput {
    deps: PipelineDeps;
    text: string;
    trigger: TraceTrigger;
    fsm: FsmState;
    scene: string[];
    lifeInScene?: boolean;
    now: () => number;
    turnId: string;
    inner?: boolean;
    triage?: boolean;
    momentSources?: string[];
    hooks?: FeedHooks;
    attachments?: PromptAttachment[];
    evidence?: EvidencePack;
    ownWords?: OwnWordReport;
    carried?: string[];
    dayDigest?: string[];
    sessionLearn?: SessionLearnItem[];
    from?: string;
}
export interface LookupLoopResult {
    parsed: ReturnType<typeof parseAction> | undefined;
    leadingMessages: string[];
    bareWord: boolean;
    historyTurns: number;
    todos: TodoRef[];
    lookup: {
        rounds: number;
        hits: number;
        empty: number;
        scopes: string[];
    };
    lookupPack: EvidencePack;
    lastSearch?: SearchOnceResult;
    webPack?: WebPack;
    lookupHandles: string[];
    actions: ActionReceipt[];
    delivered: string[];
    error?: string;
}
export declare function runLookupLoop(input: LookupLoopInput): Promise<LookupLoopResult>;
