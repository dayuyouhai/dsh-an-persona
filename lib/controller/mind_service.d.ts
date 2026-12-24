import type { MindStore } from '../memory/mind_store.js';
import { type MindEntry, type MindInput } from '../memory/mind.js';
import { type MindMove, type MindMoveResult } from '../memory/mind_evolve.js';
import type { ImagineSeeds } from './imagine_rhythm.js';
import { type WakeThought } from './mind_lifecycle.js';
export type { WakeThought } from './mind_lifecycle.js';
export interface ThreadQuestion {
    headId: string;
    text: string;
    question: string;
    since: string;
}
export interface EvidenceInput {
    headId: string;
    text: string;
    why: string;
    knowledgeId: string;
    counter?: string;
}
export interface MindService {
    all(): MindEntry[];
    capture(input: MindInput, basedOn: string[], sourceId?: string): string | undefined;
    topThread(): WakeThought | undefined;
    imagineSeeds(offset?: number): ImagineSeeds | undefined;
    evolve(clusterHeadId: string, move: MindMove): {
        ok: true;
        applied: MindMoveResult;
        id?: string;
    } | {
        ok: false;
        code: 'stale' | 'rejected';
        reason?: string;
    };
    threadQuestions(limit?: number): ThreadQuestion[];
    rememberEvidence(input: EvidenceInput): string | undefined;
    attachCounter(headId: string, counter: string): boolean;
    rememberWake(entry: {
        text: string;
        why: string;
        weight?: number;
        basedOn?: string[];
    }): void;
    markSpoken(messages: string[]): void;
    settle(texts: string[]): number;
    promote(text: string): {
        id: string;
        kind: string;
    } | undefined;
    markSpokenById(id: string): void;
    markLooked(ids: string[]): void;
    snapshot(): Array<{
        id: string;
        kind: string;
        text: string;
        heat: 'hot' | 'warm' | 'cold';
        hits: number;
        lastAt: string;
        firstAt: string;
        why: string;
        supersededBy?: string;
        settled?: boolean;
        clusterId?: string;
        derivedFrom?: string;
        usedAt?: string;
    }>;
}
export interface MindServiceDeps {
    mind: MindStore;
    now?: () => Date;
    random?: () => number;
    canImagine?: () => boolean;
}
export declare function createMindService(deps: MindServiceDeps): MindService;
