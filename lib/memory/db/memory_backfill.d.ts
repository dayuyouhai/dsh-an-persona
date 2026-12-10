import type { DatabaseSync } from 'node:sqlite';
export declare function backfillMemoryLayers(truth: DatabaseSync, layersDb?: DatabaseSync): number;
export declare function ensureMemoryLayers(truth: DatabaseSync, layersDb?: DatabaseSync): number;
