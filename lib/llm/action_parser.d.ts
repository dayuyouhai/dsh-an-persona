import { type CommitmentIntent, type ExperienceWrite, type IdentityClaim, type LearnIntent, type LookupIntent, type MindCandidate, type RemindIntent, type SearchIntent, type TurnRecordDraft } from './contract.js';
import type { LifePatch } from '../core/life_state.js';
import type { LifePlanOp } from '../core/life_plan.js';
import type { CallIntent } from './call_intent.js';
import type { WorldGoRaw } from './contract_world.js';
import type { TriageIntent } from '../core/life_triage.js';
export interface ParsedAction {
    kind: 'silent' | 'speak' | 'lookup' | 'search' | 'call';
    messages: string[];
    why?: string;
    experience?: ExperienceWrite;
    mind?: MindCandidate;
    mark?: string;
    source?: string;
    identity?: IdentityClaim;
    lookup?: LookupIntent;
    search?: SearchIntent;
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
    settle?: number[];
    confirm?: number[];
    ask?: number[];
    remind?: RemindIntent[];
    commitment?: CommitmentIntent[];
    used?: string[];
    sawReasoning: boolean;
}
export type ParseResult = {
    ok: true;
    parsed: ParsedAction;
} | {
    ok: false;
    error: string;
};
export declare function parseAction(raw: unknown, nowMs?: number): ParseResult;
