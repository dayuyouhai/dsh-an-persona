import type { RecordsDb } from './db/store.js';
import { type TicEntry, type TicSnapshotView } from '../core/tic.js';
export declare function mergeTic(list: TicEntry[], input: Omit<TicEntry, 'learnedAt'>, now?: string): TicEntry[];
export declare function ticLine(list: TicEntry[], limit?: number, max?: number): string;
export interface TicRuntime {
    read(): TicEntry[];
    line(): string;
    add(input: Omit<TicEntry, 'learnedAt'>): {
        ok: true;
        entry: TicEntry;
    } | {
        ok: false;
        error: string;
    };
    remove(text: string): {
        ok: true;
    } | {
        ok: false;
        error: string;
    };
    rollback(version: number): {
        ok: true;
        version: number;
        entries: TicEntry[];
    } | {
        ok: false;
        error: string;
    };
    snapshots(): TicSnapshotView[];
}
export declare function createTicRuntime(db: RecordsDb | undefined): TicRuntime;
