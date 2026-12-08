import { ObjectIndexHealth } from '../memory/object_health.js';
import type { AutoRecallDeps } from './auto_recall.js';
import type { DbHandle } from '../memory/db/connect.js';
import type { DebugLog } from '../memory/debug_log.js';
export interface ObjectRecallSource {
    db?: DbHandle;
    objectRouter?: () => 'off' | 'shadow' | 'on';
    objectAutoBuild?: boolean;
    debug?: Pick<DebugLog, 'write'>;
}
export interface ObjectRecallParts extends Pick<AutoRecallDeps, 'objectIndex' | 'objectRouter' | 'traceObjectRoute' | 'objectHealth'> {
    objectHealth?: ObjectIndexHealth;
}
export declare function objectRecallWiring(deps: ObjectRecallSource): ObjectRecallParts;
