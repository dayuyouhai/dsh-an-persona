import { type PromptBlock } from './prompt_blocks.js';
import type { WireMessage } from './messages.js';
export declare function extractJson(text: string): unknown;
export interface RepairRequest {
    system: string;
    blocks: PromptBlock[];
}
export declare function buildRepairRequest(said: string): RepairRequest;
export declare function parseRepairedSpeech(said: string, raw: string): string[] | undefined;
export declare function buildRejectMessages(wire: ReadonlyArray<WireMessage>, bad: string): WireMessage[];
