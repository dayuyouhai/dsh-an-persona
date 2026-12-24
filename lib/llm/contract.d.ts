import type { PromptAttachment } from '../core/attachment.js';
import type { EvidencePack } from '../memory/evidence_pack.js';
import type { OwnWordReport } from '../memory/own_words.js';
import type { TurnRecordDraft } from '../memory/turn_commit.js';
export type { TurnRecordDraft } from '../memory/turn_commit.js';
export type { LookupScopeName } from '../memory/lookup_kernel.js';
import { type CallIntent } from './call_intent.js';
import type { TriageIntent } from '../core/life_triage.js';
import { type LookupIntent } from './contract_lookup.js';
import { type SearchIntent } from './contract_search.js';
import type { WebPack } from '../core/search_types.js';
import { type WorldGoRaw } from './contract_world.js';
import type { LifePatch } from '../core/life_state.js';
import type { LifePlanOp } from '../core/life_plan.js';
import type { SelfStats } from '../memory/self_stats.js';
import type { SessionLearnItem } from '../memory/session_learn.js';
export type { LookupIntent } from './contract_lookup.js';
export type { SearchIntent } from './contract_search.js';
export type ActionKind = 'silent' | 'speak' | 'lookup' | 'search' | 'call';
export interface ExperienceDelta {
    key: string;
    value: string;
    confidence: number;
}
export interface LearnIntent {
    source: 'attachment' | 'url' | 'text' | 'topic' | 'search';
    url?: string;
    text?: string;
    search?: string;
    which?: number;
    focus?: string;
    target?: 'tic';
    voice?: string;
}
export type ExperienceWrite = ExperienceDelta | ExperienceDelta[];
export interface MindCandidate {
    kind: 'thought' | 'thread' | 'stance' | 'imagine';
    text: string;
    why?: string;
    weight?: number;
    seed?: string;
    grounded?: boolean;
}
export interface ReasonedOutput {
    why?: string;
    action: ActionKind;
    messages: string[];
    experience?: ExperienceWrite;
    mind?: MindCandidate;
    mark?: string;
    source?: string;
    lookup?: LookupIntent;
    search?: SearchIntent;
    used?: string[];
    learn?: LearnIntent;
    record?: TurnRecordDraft;
    triage?: TriageIntent;
    life?: LifePatch[];
    plan?: LifePlanOp[];
    world?: WorldGoRaw;
    island?: {
        clues: unknown[];
    };
    call?: CallIntent;
    identity?: IdentityClaim;
    reasoning?: string;
    settle?: number[];
    confirm?: number[];
    ask?: number[];
    commitment?: CommitmentIntent[];
    remind?: RemindIntent[];
}
export interface RemindIntent {
    no?: number;
    text?: string;
    at: string;
    quote: string;
}
export interface CommitmentIntent {
    text: string;
    quote: string;
    action: string;
    done: string;
}
export interface IdentityClaim {
    claim: string;
    evidence: string;
    confidence: number;
}
export interface HistoryTurn {
    role: 'user' | 'persona';
    text: string;
    at?: string;
    why?: string;
    src?: 'wake';
    attachmentNote?: string;
}
export interface ReasonInput {
    text: string;
    attachments?: PromptAttachment[];
    state: string;
    trigger?: string;
    inner?: boolean;
    momentSources?: string[];
    triage?: boolean;
    scope?: string;
    from?: string;
    turnId?: string;
    brief: string;
    constitution?: string;
    personNote?: string[];
    todoBlock?: string;
    lifeToday?: string[];
    lifeState?: string[];
    capabilities?: string[];
    stats?: SelfStats;
    receipt?: string[];
    scene?: string[];
    evidence?: EvidencePack;
    ownWords?: OwnWordReport;
    dayDigest?: string[];
    carried?: string[];
    sessionLearn?: SessionLearnItem[];
    todayTimeline?: string[];
    lookupPack?: EvidencePack;
    webPack?: WebPack;
    search?: boolean;
    turnNotes?: string[];
    history?: HistoryTurn[];
    lastUserAt?: string;
    now?: number;
}
export declare const LIMITS: {
    readonly maxExperience: 3;
    readonly maxQueryChars: 400;
    readonly maxWhyChars: 160;
    readonly maxMarkChars: 60;
    readonly maxRemind: 3;
    readonly maxCommitment: 3;
    readonly maxUsed: 4;
};
export type ValidationResult = {
    ok: true;
    output: ReasonedOutput;
} | {
    ok: false;
    error: string;
};
export declare function validateOutput(raw: unknown, nowMs?: number): ValidationResult;
