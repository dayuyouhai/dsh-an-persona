import type { Ledger } from './db/ledger.js';
import type { LifeFrame } from '../core/life_state.js';
export interface LifeStateStore {
    read(): LifeFrame | undefined;
    update(work: (current: LifeFrame) => LifeFrame): LifeFrame | undefined;
    problems(): string[];
}
export declare function createLifeStateStore(ledger: Ledger): LifeStateStore;
