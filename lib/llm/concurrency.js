import { isLocalModel } from './model_timeout.js';
export const LOCAL_TARGET_CAPACITY = 1;
export const REMOTE_TARGET_CAPACITY = 4;
export const MAX_QUEUED_BACKGROUND = 32;
export function targetBucketOf(selection) {
    const provider = (selection.provider ?? '').trim();
    const model = (selection.model ?? '').trim();
    return isLocalModel(selection)
        ? { key: `local:${provider}`, capacity: LOCAL_TARGET_CAPACITY }
        : { key: `remote:${provider}/${model}`, capacity: REMOTE_TARGET_CAPACITY };
}
