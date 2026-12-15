import type { PromptAttachment } from '../core/attachment.js';
import type { StoredFile } from '../memory/attachment_files.js';
import type { PipelineResult } from './pipeline_types.js';
export declare const DOCK_MERGE_WINDOW_MS = 2000;
export declare const DOCK_TYPING_MAX_HOLD_MS = 20000;
export interface TurnInput {
    text: string;
    mentions: boolean;
    attachments?: PromptAttachment[];
    files?: StoredFile[];
    from?: string;
    record?: () => void;
    deferCommit?: boolean;
}
export type TurnInner = (input: TurnInput, hooks?: {
    onMessage?: (text: string, index: number) => void;
}) => Promise<PipelineResult>;
export type TurnResult = PipelineResult & {
    skipped?: boolean;
    spokenToUser?: string[];
};
export interface TurnGateOptions {
    mergeWindowMs?: number | (() => number);
    typingMaxHoldMs?: number;
    now?: () => number;
    schedule?: (run: () => void, ms: number) => unknown;
    cancel?: (handle: unknown) => void;
}
export interface TurnGate {
    feed(input: TurnInput, hooks?: {
        onMessage?: (text: string, index: number) => void;
    }): Promise<TurnResult>;
    setTyping(typing: boolean): void;
    pending(): number;
    idle(): Promise<void>;
}
export declare function createTurnGate(inner: TurnInner, options?: TurnGateOptions): TurnGate;
