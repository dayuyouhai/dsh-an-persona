import type { RecordsDb } from './db/store.js';
export type SubjectiveSource = 'confirmed' | 'said' | 'searched';
export interface SubjectiveRecord {
    id: string;
    key: string;
    value: string;
    confidence: number;
    at: string;
    basedOn: string[];
    source?: SubjectiveSource;
    label?: string;
}
export interface SubjectiveInput {
    key: string;
    value: string;
    confidence: number;
    basedOn?: string[];
    source?: SubjectiveSource;
}
export interface SubjectiveLog {
    put(input: SubjectiveInput): SubjectiveRecord | undefined;
    current(): Record<string, SubjectiveRecord>;
    search(query: string, limit: number): SubjectiveRecord[];
    keyCount(): number;
}
export interface SubjectiveOptions {
    now?: () => Date;
}
export declare function createSubjectiveLog(db: RecordsDb | undefined, options?: SubjectiveOptions): SubjectiveLog;
