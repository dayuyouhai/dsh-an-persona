import { type PromptBlock } from './prompt_blocks.js';
export interface SystemInput {
    platformConnected: boolean;
    actions?: boolean;
    search?: boolean;
    triage?: boolean;
    share?: boolean;
}
export declare function assembleSystemBlocks(input: SystemInput): PromptBlock[];
export declare function systemPurpose(input: SystemInput): 'chat' | 'triage';
export declare function assembleSystem(input: SystemInput): string;
