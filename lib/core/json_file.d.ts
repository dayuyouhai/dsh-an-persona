export interface JsonFile {
    exists(file: string): boolean;
    read<T = unknown>(file: string): T | undefined;
    writeAtomic(file: string, value: unknown): void;
    remove(file: string): boolean;
}
export declare function createJsonFile(): JsonFile;
