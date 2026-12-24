import type { LlmStreamPort } from './client.js';
import type { LlmEvidence } from './guard.js';
import { type ModelSelectionLike } from './model_timeout.js';
import type { PersonaSource } from '../kernel/contracts/persona.js';
import { type BlockTrace, type PromptBlock } from './prompt_blocks.js';
import { type WirePrompt } from './prompt_compiler.js';
import { INFER_PURPOSES, type InferModelRole, type InferPurposeId } from './purposes.js';
import { type ModelSlot, type SlotSnapshot } from './slot.js';
export interface InferRequest {
    purpose: InferPurposeId;
    model?: InferModelRole;
    scope?: string;
    systemBlocks: readonly PromptBlock[];
    blocks?: readonly PromptBlock[];
    wire?: WirePrompt;
    evidence?: readonly LlmEvidence[];
    inner?: boolean;
    temperature?: number;
    maxTokens?: number;
    onDelta?: (text: string) => void;
    front?: boolean;
    signal?: AbortSignal;
}
export interface InferOk {
    ok: true;
    text: string;
    reasoning: string;
    reasoningChars: number;
    stop?: 'idle' | 'max' | 'think';
    system: string;
    user: string;
    model: string;
    ms: number;
    blocks: BlockTrace[];
}
export interface InferFail {
    ok: false;
    reason: 'no-model' | 'queue-full';
    system: string;
    user: string;
    model: '';
    ms: number;
    blocks: BlockTrace[];
}
export type InferResult = InferOk | InferFail;
export interface InferLogEntry {
    at: string;
    purpose: InferPurposeId;
    name: string;
    ok: boolean;
    reason?: string;
    model: string;
    ms: number;
    chars: number;
    blocks: BlockTrace[];
}
export interface InferStats {
    calls: number;
    lastAt: string | null;
    byPurpose: Record<string, {
        calls: number;
        failures: number;
        lastMs: number;
    }>;
    slot: SlotSnapshot[];
}
export interface PromptSnapshotBlock {
    id: string;
    name: string;
    slot: BlockTrace['slot'];
    text: string;
    chars: number;
    denied?: boolean;
    over?: boolean;
}
export interface PromptSnapshot {
    at: string;
    purpose: InferPurposeId;
    name: string;
    system: string;
    user: string;
    blocks: PromptSnapshotBlock[];
}
export interface InferPort {
    run(request: InferRequest): Promise<InferResult>;
    available(purpose: InferPurposeId): boolean;
    recent(limit?: number): InferLogEntry[];
    prompts?(limit?: number): PromptSnapshot[];
    stats(): InferStats;
}
export interface InferGatewayDeps {
    llm?: LlmStreamPort;
    persona: PersonaSource;
    slot: ModelSlot;
    models: {
        chat: () => ModelSelectionLike | undefined;
        brain: () => ModelSelectionLike | undefined;
        search: () => ModelSelectionLike | undefined;
        vision: () => ModelSelectionLike | undefined;
        searchMode?: () => 'follow' | 'custom';
    };
    resolveReasoningEffort?: (model: {
        provider: string;
        model: string;
    }) => string | undefined | Promise<string | undefined>;
    resolveLocalIdleTimeoutMs?: () => number | undefined;
    idleTimeoutMs?: number;
    maxWaitMs?: number;
    thinkingBudgetMs?: number;
}
export declare function createInferGateway(deps: InferGatewayDeps): InferPort;
export { INFER_PURPOSES };
