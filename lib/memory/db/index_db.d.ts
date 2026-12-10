import type { DbOpenResult } from './connect.js';
export declare const INDEX_SCHEMA_VERSION = 2;
export declare function indexDbPathOf(dataDir: string): string;
export declare function openIndexDb(dataDir: string, options?: {
    file?: string;
}): DbOpenResult;
