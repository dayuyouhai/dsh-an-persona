export type CapabilityKind = 'say' | 'lookup' | 'learn' | 'todo' | 'action' | 'field' | 'rule';
export type CapabilityForm = 'line' | 'record' | 'query' | 'template';
export interface CapabilityEntry {
    id: string;
    name: string;
    kind: CapabilityKind;
    when: string;
    brief: string;
    detail: string[];
    recordLabel?: string;
    source: string[];
    form: CapabilityForm;
}
export declare const CAPABILITY_ENTRIES: CapabilityEntry[];
export declare const HOT_CAPABILITIES: string[];
export declare const WARM_TRIGGERS: Record<string, string[]>;
export declare const HINT_LIMIT = 3;
export declare function capabilityHints(text: string, limit?: number): string[];
export declare function capabilityEntry(id: string): CapabilityEntry;
export declare function capabilityText(id: string): string;
export declare function capabilityLines(id: string): string[];
export declare function capabilityRecordLine(): string;
export declare function capabilityDirectory(): string[];
export declare function searchCapabilities(query: string, limit: number): CapabilityEntry[];
