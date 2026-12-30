import type { CallIntent } from '../llm/call_intent.js';
import type { SearchIntent } from '../llm/contract.js';
import { type SearchOnceResult, type WebPack } from '../core/search_types.js';
import type { ActionReceipt } from './receipt.js';
import { type DirectSearchResult, type PipelineDeps, type SearchPort } from './pipeline_types.js';
export interface CallStepInput {
    call: CallIntent;
    seen: Set<string>;
    rounds: number;
    calls: number;
    stopPushed: number;
    hardCeil: number;
    runAction: PipelineDeps['runAction'];
    scope?: string;
    turnId: string;
    now: number;
}
export interface CallStepResult {
    notes: string[];
    action?: ActionReceipt;
    calls: number;
    stopPushed: number;
    stop: boolean;
}
export declare function runCallStep(input: CallStepInput): Promise<CallStepResult>;
export interface SearchStepInput {
    intent: SearchIntent;
    port?: SearchPort;
    seen?: Set<string>;
    stopPushed?: number;
    rounds: number;
    hardCeil: number;
}
export interface SearchStepResult {
    note?: string;
    stop: boolean;
    rounds: number;
    stopPushed: number;
    lastSearch?: SearchOnceResult;
    webPack?: WebPack;
}
export declare function runSearchStep(input: SearchStepInput): Promise<SearchStepResult>;
export interface ToolStepInput extends Omit<SearchStepInput, 'intent' | 'port'> {
    kind: 'search' | 'call';
    search?: SearchIntent;
    call?: CallIntent;
    seen: Set<string>;
    calls: number;
    stopPushed: number;
    runAction: PipelineDeps['runAction'];
    scope?: string;
    turnId: string;
    now: number;
    port?: SearchPort;
}
export interface ToolStepResult {
    notes: string[];
    action?: ActionReceipt;
    rounds: number;
    calls: number;
    stopPushed: number;
    lastSearch?: SearchOnceResult;
    webPack?: WebPack;
    stop: boolean;
}
export declare function runToolStep(input: ToolStepInput): Promise<ToolStepResult>;
export declare function directSearchQuery(text: string): string | undefined;
export declare function runDirectSearch(input: {
    text: string;
    port?: SearchPort;
}): Promise<DirectSearchResult | undefined>;
