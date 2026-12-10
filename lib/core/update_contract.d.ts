export type UpdateState = 'available' | 'current' | 'error' | 'unknown';
export interface UpdateSnapshot {
    state: UpdateState;
    local: string;
    latest: string | null;
    url: string | null;
    checkedAt: string | null;
    checking: boolean;
    dismissed: boolean;
    error?: string;
}
export interface UpdateApi {
    status(): UpdateSnapshot;
    check(force?: boolean): Promise<UpdateSnapshot>;
    dismiss(version: string): UpdateSnapshot;
    getNotes(version: string): Promise<UpdateNotes>;
}
export interface UpdateNotes {
    version: string;
    notes: string | null;
    url: string | null;
    error?: string;
}
export interface ParsedVersion {
    parts: [number, number, number];
    pre: string[];
}
export declare function parseVersion(value: unknown): ParsedVersion | null;
export declare function compareVersions(left: unknown, right: unknown): number | null;
