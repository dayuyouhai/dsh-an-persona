import type { VectorStore } from '../memory/vector/store.js';
export interface ActivateRetiredResult {
    scopes: number;
    points: number;
}
export declare function activateRetiredModel(store: VectorStore, model: string, running: Promise<void> | undefined): Promise<ActivateRetiredResult>;
