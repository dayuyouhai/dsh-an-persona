import type { LifePatch } from '../core/life_state.js';
export declare const LIFE_PATCH_LIMIT = 4;
export declare function parseLifePatches(raw: unknown, max: number): LifePatch[] | undefined;
