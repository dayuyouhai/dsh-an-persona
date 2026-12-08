import { type Ledger } from './db/ledger.js';
export interface EventMark {
    at: string;
    title: string;
    basedOn: string[];
}
export interface MarkLog {
    append(input: {
        title: string;
        basedOn?: string[];
        at?: string;
    }): void;
    pending(afterAt: string): EventMark[];
    count(): number;
}
export declare function createMarkLog(ledger: Ledger, now?: () => Date): MarkLog;
