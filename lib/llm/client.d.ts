import type { ReasonInput, ReasonedOutput } from './contract.js';
import { type RejectSettings } from '../config/reject.js';
import type { InferPort } from './gateway.js';
export interface LlmExchange {
    system: string;
    user: string;
    raw: string;
    reasoning: string;
    model: string;
}
export interface Reasoner {
    readonly implementation: string;
    infer(input: ReasonInput): Promise<ReasonedOutput>;
    problem?(): string | undefined;
    last?(): LlmExchange | undefined;
    inferStream?(input: ReasonInput, onMessage: (text: string, index: number) => boolean | void): Promise<ReasonedOutput>;
}
export interface LlmStreamPort {
    stream(input: unknown): AsyncIterable<unknown>;
}
export interface DshReasonerOptions {
    gateway: InferPort;
    platformConnected?: () => boolean;
    actionsAvailable?: () => boolean;
    fallback?: Reasoner;
    resolveRejectSettings?: () => RejectSettings;
    onReject?: (event: {
        at: string;
        source: string;
        purpose: string;
        raw: string;
    }) => void;
    onExchange?: (exchange: LlmExchange, input: ReasonInput) => void;
}
export declare function createDshReasoner(options: DshReasonerOptions): Reasoner;
