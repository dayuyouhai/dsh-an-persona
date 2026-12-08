import type { Audience } from '../core/scope.js';
import type { ReasonInput } from './contract.js';
import type { InferPurposeId } from './purposes.js';
export type BlockSlot = 'system' | 'userHead' | 'state' | 'tail' | 'body' | 'parts';
export type PromptPhase = 'system' | 'user';
export interface PromptBlockSpec {
    id: string;
    name: string;
    slot: BlockSlot;
    field?: keyof ReasonInput;
    purposes: readonly InferPurposeId[] | '*';
    audience: readonly Audience[];
    order: number;
    limit?: {
        chars?: number;
    };
    editable?: boolean;
}
export declare const PROMPT_BLOCKS: readonly PromptBlockSpec[];
export interface PromptControl {
    enabled: (id: string) => boolean;
    order?: (id: string, phase: PromptPhase) => number | undefined;
    text?: (id: string) => string | undefined;
}
export declare function setPromptControl(control: PromptControl): void;
export declare function setPromptModuleGate(enabled: (id: string) => boolean): void;
export declare function phaseOf(spec: PromptBlockSpec): PromptPhase;
export declare function promptOrder(id: string, phase: PromptPhase): number;
export interface PromptBlock {
    id: string;
    name: string;
    slot: BlockSlot;
    text: string;
    chars: number;
}
export interface BlockTrace {
    id: string;
    name: string;
    slot: BlockSlot;
    chars: number;
    over?: boolean;
    denied?: boolean;
}
export declare function specOf(id: string): PromptBlockSpec;
export declare function block(id: string, text: string): PromptBlock;
export declare function assemble(blocks: readonly PromptBlock[], where: {
    purpose: InferPurposeId;
    audience: Audience;
    sep?: string;
}): {
    text: string;
    trace: BlockTrace[];
};
export declare function allows(id: string, purpose: InferPurposeId, audience: Audience): boolean;
export declare const PROMPT_FIELDS: readonly (keyof ReasonInput)[];
export declare function fieldsForbidden(audience: Audience): (keyof ReasonInput)[];
