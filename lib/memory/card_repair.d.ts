import type { DatabaseSync } from 'node:sqlite';
export interface CardRepairStatus {
    running: boolean;
    scanned: number;
    repaired: number;
    unresolved: number;
    lastAt?: string;
    lastError?: string;
}
export interface CardRepair {
    status(): CardRepairStatus;
    tick(): Promise<'done' | 'skipped'>;
    run(): Promise<CardRepairStatus>;
    stop(): void;
}
export declare function createCardRepair(options: {
    db: DatabaseSync;
    now?: () => number;
}): CardRepair;
