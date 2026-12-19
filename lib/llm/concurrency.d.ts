import { type ModelSelectionLike } from './model_timeout.js';
export declare const LOCAL_TARGET_CAPACITY = 1;
export declare const REMOTE_TARGET_CAPACITY = 4;
export declare const MAX_QUEUED_BACKGROUND = 32;
export interface TargetBucket {
    key: string;
    capacity: number;
}
export declare function targetBucketOf(selection: ModelSelectionLike): TargetBucket;
