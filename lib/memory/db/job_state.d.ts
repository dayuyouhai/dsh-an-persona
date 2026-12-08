import type { JobStateStore } from '../../kernel/contracts/job_state.js';
import type { DbHandle } from './connect.js';
export declare function ensureJobStateTable(db: DbHandle['db']): void;
export declare function createJobStateStore(handle?: DbHandle): JobStateStore;
