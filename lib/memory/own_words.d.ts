import type { RecordsDb } from './db/store.js';
export interface OwnWordStat {
    word: string;
    count: number;
    firstDay: string;
}
export interface OwnWordReport {
    words: OwnWordStat[];
    unspoken: number;
}
export declare function ownWordReport(records: RecordsDb, text: string, personId: string): OwnWordReport;
