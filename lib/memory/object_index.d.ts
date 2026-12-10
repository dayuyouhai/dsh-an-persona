export interface ObjectRow {
    id: string;
    type: string;
    canonical: string;
    confidence: number;
    at: string;
    content_date: string;
    source_id: string;
    residual_of: string;
}
export interface ObjectMemberRow {
    object_id: string;
    record_id: string;
    role: string;
    at: string;
    text: string;
}
export interface AliasRow {
    alias: string;
    object_id: string;
    source: string;
    confidence: number;
}
export interface AnchorRow {
    anchor: string;
    object_id: string;
    kind: string;
    anchor_len: number;
}
export interface ConceptRow {
    term: string;
    object_id: string;
    source: string;
    confidence: number;
    evidence: string;
}
export interface ObjectCandidate {
    object_id: string;
    canonical: string;
    type: string;
    date: string;
    confidence: number;
    quote: string;
    member_id: string;
    reason: string;
}
export type ObjectDecision = 'single' | 'set' | 'cluster' | 'ask';
export declare function dateResidual(text: string, spans: string[]): string;
export interface ObjectCluster {
    label: string;
    count: number;
    representatives: string[];
    ask: string;
}
export interface ObjectRoute {
    decision: ObjectDecision;
    candidates: ObjectCandidate[];
    reason: string;
    cluster?: ObjectCluster;
    invariants: {
        ok: boolean;
        failures: string[];
    };
}
export interface ObjectRouteInput {
    text: string;
    now: number;
    prevUserText?: string;
}
export declare class ObjectIndex {
    readonly path: string;
    private db;
    private loadedMtime;
    private loadedDataMtime;
    private objects;
    private aliases;
    private byAlias;
    private anchors;
    private dateObjects;
    private concepts;
    private memberCache;
    constructor(path: string);
    ready(): boolean;
    meta(): Record<string, string>;
    objectOf(objectId: string): ObjectRow | undefined;
    membersOf(objectId: string): ObjectMemberRow[];
    aliasSet(text: string): Set<string>;
    anchorSet(text: string): Set<string>;
    conceptSet(text: string): Set<string>;
    dateSet(text: string, now: number): Set<string>;
    prevObjects(text: string): Set<string>;
    orderCandidates(ids: Iterable<string>): string[];
    candidateOf(objectId: string, reason: string, query?: string): ObjectCandidate | undefined;
    private open;
    private ensure;
    close(): void;
}
export declare function createObjectIndex(path: string): ObjectIndex;
