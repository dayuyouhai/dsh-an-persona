import type { RecordsDb } from './db/store.js';
import type { Observation } from './drift.js';
export interface ObservationStore {
    read(): Observation[];
    write(list: Observation[]): void;
}
export declare function createDriftStore(db: RecordsDb | undefined): ObservationStore;
