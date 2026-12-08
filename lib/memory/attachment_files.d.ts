import type { RecordsDb } from './db/store.js';
export interface StoredFile {
    id: string;
    name: string;
    mime: string;
    bytes: number;
    path: string;
    at: string;
    caption?: string;
    excerpt?: string;
    context?: string;
    learned?: LearnedLink[];
}
export interface LearnedLink {
    id: string;
    title: string;
    at: string;
}
export interface PutFileInput {
    bytes: Uint8Array;
    name: string;
    mime: string;
    at?: Date;
    caption?: string;
    excerpt?: string;
}
export declare const MAX_EXCERPT_CHARS = 2000;
export declare function textExcerpt(bytes: Uint8Array, mime: string, name: string): string | undefined;
export declare const MAX_FILE_BYTES: number;
export declare function isFileId(value: string): boolean;
export declare function safeName(raw: string): string;
export interface FileStore {
    put(input: PutFileInput): Promise<StoredFile>;
    read(id: string): Promise<Uint8Array | undefined>;
    meta(id: string): StoredFile | undefined;
    annotate(id: string, patch: {
        caption?: string;
        context?: string;
        learned?: LearnedLink[];
    }): StoredFile | undefined;
    list(): StoredFile[];
    absPath(id: string): string | undefined;
    root: string;
}
export declare function createFileStore(db: RecordsDb | undefined, dataDir: string, options?: {
    now?: () => Date;
    maxBytes?: number;
}): FileStore;
