import type { Audience } from '../core/scope.js';
import { type BlockTrace, type PromptBlock } from './prompt_blocks.js';
import type { InferPurposeId } from './purposes.js';
import type { WireMessage } from './messages.js';
export interface WirePrompt {
    id: string;
    messages: readonly WireMessage[];
    trace?: readonly BlockTrace[];
}
export interface CompileInput {
    purpose: InferPurposeId;
    audience: Audience;
    systemBlocks: readonly PromptBlock[];
    userBlocks?: readonly PromptBlock[];
    wire?: WirePrompt;
}
export interface CompiledPrompt {
    system: string;
    messages: readonly WireMessage[];
    user: string;
    trace: BlockTrace[];
    rendered: Array<BlockTrace & {
        text: string;
    }>;
}
export declare function compilePrompt(input: CompileInput): CompiledPrompt;
