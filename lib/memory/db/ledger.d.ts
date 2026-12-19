import type { DbHandle } from './connect.js';
export declare const LEDGER_KEYS: {
    readonly wake: "ledger:wake";
    readonly consolidation: "ledger:consolidation";
    readonly marks: "ledger:marks";
    readonly moment: "ledger:moment";
    readonly share: "ledger:share";
    readonly maintenance: "ledger:maintenance";
    readonly learn: "ledger:learn";
    readonly learnTopics: "ledger:learn-topics";
    readonly learnLocal: "ledger:learn-local";
    readonly lastChannel: "ledger:last-channel";
    readonly life: "ledger:life";
    readonly lifeState: "ledger:life-state";
    readonly learnMerge: "ledger:learn-merge";
    readonly reject: "ledger:reject";
    readonly reply: "ledger:reply";
    readonly mindEvolve: "ledger:mind-evolve";
};
export interface Ledger {
    read<T>(key: string): T | undefined;
    update<T>(key: string, work: (current: T | undefined) => T): T | undefined;
    reset<T>(key: string, value: T | undefined): boolean;
    broken(key: string): boolean;
    problems(): string[];
}
export declare function createLedger(handle: DbHandle | undefined): Ledger;
