import { type LifeState } from '../core/life.js';
export declare function appendInterrupt(state: LifeState, cleaned: string, id: string, at: string): void;
export declare function removeQueueItem(state: LifeState, id: string): boolean;
