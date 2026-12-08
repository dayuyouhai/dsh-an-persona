export interface JsonlStore {
    append(file: string, record: unknown): void;
    readTail<T>(file: string, limit: number): T[];
    readTailWhere<T>(file: string, limit: number, predicate: (record: T) => boolean): T[];
    writeJsonAtomic(file: string, value: unknown): void;
    readJson<T>(file: string): T | undefined;
    probeWritable(dir: string): boolean;
    byteSize(file: string): number;
}
export declare function createJsonlStore(): JsonlStore;
