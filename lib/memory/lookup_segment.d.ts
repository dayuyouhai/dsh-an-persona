import type { ChatRow } from './lookup_kernel.js';
export declare const CONTEXT_BEFORE = 8;
export declare const CONTEXT_AFTER_MAX = 3;
export declare const SEGMENT_GAP_MS: number;
export declare function segmentAround(rows: ChatRow[], hitKey: string): ChatRow[];
