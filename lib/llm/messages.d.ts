import type { ReasonInput } from './contract.js';
import type { AdmittedImageRef } from '../core/attachment.js';
import { type Audience } from '../core/scope.js';
import { type BlockTrace } from './prompt_blocks.js';
export type WirePart = {
    type: 'text';
    text: string;
} | {
    type: 'image';
    attachment: AdmittedImageRef;
};
export type WireMessage = {
    role: string;
    content: WirePart[];
};
export declare function isAutonomousRound(trigger: string | undefined): boolean;
export interface SituationSections {
    lines: string[];
    trace: BlockTrace[];
}
export declare function situationSections(input: ReasonInput, audience: Audience): SituationSections;
export declare function situationLines(input: ReasonInput): string[];
export declare function buildMessages(input: ReasonInput, situation: string[], trace?: BlockTrace[]): WireMessage[];
