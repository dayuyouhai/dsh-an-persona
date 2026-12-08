import type { DatabaseSync } from 'node:sqlite';
export interface RecordVectorRow {
    kind: string;
    id: string;
    at: string;
    text: string;
    scope: string;
}
export interface RecordRowsDeps {
    textOf: (value: unknown) => string;
    parseBody: <T>(raw: unknown) => T | undefined;
}
export declare function vectorRowsOf(handle: DatabaseSync, deps: RecordRowsDeps): RecordVectorRow[];
