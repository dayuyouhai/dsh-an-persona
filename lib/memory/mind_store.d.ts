import type { DbHandle } from './db/connect.js';
import type { MindEntry } from './mind.js';
export interface MindStore {
    all(): MindEntry[];
    save(entries: MindEntry[]): void;
    search(query: string, limit: number): MindEntry[];
    count(): number;
}
export declare function createMindStore(handle: DbHandle | undefined): MindStore;
