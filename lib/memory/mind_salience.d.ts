import type { MindEntry } from './mind.js';
export declare const MIND_FLOOR = 0.5;
export declare function mindSalience(entry: MindEntry, now?: number): number;
export declare function mindSalienceForEviction(entry: MindEntry, now?: number): number;
