export declare const LOOKUP_SCOPES: readonly ["chat", "events", "self", "person", "mind", "file", "think", "learn", "records", "summary", "capability"];
export declare const LOOKUP_SCOPE_NAMES: readonly ["all", "chat", "events", "self", "person", "mind", "file", "think", "learn", "records", "summary", "capability"];
export type LookupScope = (typeof LOOKUP_SCOPES)[number];
export type LookupScopeName = (typeof LOOKUP_SCOPE_NAMES)[number];
export type LookupKind = LookupScope;
export declare const LOOKUP_KINDS: readonly ["chat", "events", "self", "person", "mind", "file", "think", "learn", "records", "summary", "capability"];
export type RecallProvenance = 'primary' | 'statement' | 'derived';
export interface MemoryChild {
    kind: LookupKind;
    id: string;
    at?: string;
    text?: string;
    role?: 'user' | 'persona';
}
export interface MemoryHit {
    kind: LookupKind;
    id: string;
    sourceScope: string;
    personId: string;
    at: string;
    text: string;
    focus?: string;
    focusKey?: string;
    provenance?: RecallProvenance;
    score?: number;
    evidence?: string[];
    occurrences?: string[];
    children?: MemoryChild[];
    coverage?: 'full' | 'partial' | 'miss';
    contentHash?: string;
    handle?: string;
    trusted?: boolean;
}
export interface HitLine {
    text: string;
    id?: string;
    at?: string;
    focus?: string;
    focusKey?: string;
    provenance?: RecallProvenance;
    score?: number;
    evidence?: string[];
    sourceScope?: string;
    personId?: string;
    contentHash?: string;
    children?: MemoryChild[];
    coverage?: 'full' | 'partial' | 'miss';
    trusted?: boolean;
}
export interface HitContext {
    kind: LookupKind;
    sourceScope: string;
    personId: string;
}
export declare function lineHits(ctx: HitContext, lines: HitLine[]): MemoryHit[];
export declare const HITS_TEXT_CHAR_BUDGET = 4000;
export declare function hitsText(hits: MemoryHit[], budget?: number): string[];
