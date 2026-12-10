import type { Ledger } from '../memory/db/ledger.js';
export interface LastChannelMark {
    scope: string;
    at: string;
}
export interface LastChannel {
    mark(scope: string): boolean;
    read(): LastChannelMark | undefined;
    platformScope(): string | undefined;
}
export declare function createLastChannel(ledger: Ledger, now?: () => string): LastChannel;
