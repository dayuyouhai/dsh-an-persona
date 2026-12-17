import type { DbHandle } from './db/connect.js';
import type { EvidencePack } from './evidence_pack.js';
export type RecallSampleOptionRole = 'user' | 'persona' | 'unknown';
export type RecallSampleOrigin = 'live' | 'backfill';
export interface RecallSampleOption {
    key: string;
    text: string;
    at: string;
    role: RecallSampleOptionRole;
}
export interface RecallSample {
    id: string;
    at: string;
    query: string;
    queryHash: string;
    scope: string;
    origin: RecallSampleOrigin;
    createdAt: string;
    recalled: number;
    options: RecallSampleOption[];
}
export declare const SAMPLE_LIMIT_LIVE = 200;
export declare const SAMPLE_LIMIT_BACKFILL = 100;
export declare const SAMPLE_LIMIT = 300;
export interface BuildRecallSampleInput {
    query: string;
    at: string;
    evidence: Pick<EvidencePack, 'items'>;
    chatById?: (id: string) => {
        text?: string;
        role?: string;
        at?: string;
    } | undefined;
    now?: () => Date;
}
export declare function roleOfSample(value: unknown): RecallSampleOptionRole;
export declare function buildRecallSample(input: BuildRecallSampleInput): RecallSample | undefined;
export interface RecallSampleStore {
    add(sample: RecallSample): boolean;
    list(limit?: number): RecallSample[];
    count(): number;
}
export declare function createRecallSampleStore(handle: DbHandle): RecallSampleStore;
