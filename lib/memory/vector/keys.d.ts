export declare function chatKey(at: string, role: string, text: string): string;
export declare function chatKeyAt(key: string): string | undefined;
export declare function eventKey(id: string | undefined, at: string, title: string): string;
export declare function mindKey(id: string | undefined, text: string): string;
export declare function subjectiveKey(key: string, at: string): string;
export declare function fileKey(id: string): string;
export declare function learnKey(id: string): string;
export declare function chunkKey(id: string): string;
export declare function baseKeyOf(key: string): string;
export declare function recordKey(kind: string, id: string, text: string): string;
export interface RecordKeyParts {
    kind: string;
    id: string;
}
export declare function parseRecordKey(key: string): RecordKeyParts | undefined;
