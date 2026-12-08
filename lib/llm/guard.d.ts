import type { LlmStreamPort } from './client.js';
export type LlmPurpose = 'chat' | 'fact_extract' | 'memory_write' | 'tool_args' | 'scheduled_send' | 'diary' | 'image_caption' | 'creative';
export interface LlmEvidence {
    id: string;
    kind: 'chat' | 'tool' | 'fact';
    at: string;
    text: string;
    sourceUrl?: string;
    fetchedAt?: string;
    verified?: boolean;
}
export interface LlmGuardRequest {
    purpose?: LlmPurpose;
    evidence?: LlmEvidence[];
    verify?: (text: string) => Promise<boolean> | boolean;
    onChunk?: (chunk: unknown) => void;
}
export declare class GuardBlockedError extends Error {
    readonly code: string;
    constructor(code: string, message: string);
}
export declare function createGuardedLlm(inner: LlmStreamPort): LlmStreamPort;
