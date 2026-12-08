import { type CommitmentIntent, type ExperienceWrite, type IdentityClaim, type LearnIntent, type LookupIntent, type MindCandidate, type RemindIntent, type Speakable } from './contract.js';
import type { LifePatch } from '../core/life_state.js';
import type { Claim } from './claim.js';
import type { CallIntent } from './call_intent.js';
import type { TriageIntent } from '../core/life_triage.js';
export interface ParsedAction {
    kind: 'silent' | 'speak' | 'lookup' | 'call';
    messages: string[];
    why?: string;
    experience?: ExperienceWrite;
    mind?: MindCandidate;
    mark?: string;
    speakable?: Speakable;
    claim?: Claim;
    identity?: IdentityClaim;
    lookup?: LookupIntent;
    learn?: LearnIntent;
    triage?: TriageIntent;
    life?: LifePatch[];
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
