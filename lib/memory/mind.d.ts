export type MindKind = 'thought' | 'thread' | 'stance' | 'imagine';
export interface MindEntry {
    id: string;
    kind: MindKind;
    text: string;
    why: string;
    basedOn: string[];
    weight: number;
    hits: number;
    firstAt: string;
    lastAt: string;
    spokenAt?: string;
    lookedAt?: string;
    mentionCount: number;
    supersededBy?: string;
    settledAt?: string;
    seed?: string;
    grounded?: boolean;
    clusterId?: string;
    derivedFrom?: string;
    usedAt?: string;
}
export interface MindInput {
    kind: MindKind;
    text: string;
    why?: string;
    weight?: number;
    replaces?: string;
    promote?: string;
    seed?: string;
    grounded?: boolean;
}
export declare const MIND_LIMITS: Record<MindKind, number>;
export declare const MIND_FLOOR = 0.5;
export declare function mindSalience(entry: MindEntry, now?: number): number;
export declare function mindSalienceForEviction(entry: MindEntry, now?: number): number;
export declare function isLiveMind(entry: MindEntry): boolean;
export declare function activeMind(entries: MindEntry[], now?: number): MindEntry[];
export declare function briefMind(entries: MindEntry[], now?: number): MindEntry | undefined;
export declare function recentThought(entries: MindEntry[], now?: number, windowMs?: number): MindEntry | undefined;
export declare function mergeMind(entries: MindEntry[], input: MindInput, basedOn: string[], now?: string, sourceId?: string): MindEntry[];
export declare function promoteMind(entries: MindEntry[], text: string, now?: string): MindEntry[];
export declare function settleMind(entries: MindEntry[], texts: string[], now?: string): MindEntry[];
export declare function markSpoken(entries: MindEntry[], messages: string[], now?: string): MindEntry[];
export declare function markSpokenById(entries: MindEntry[], id: string, now?: string): MindEntry[];
export declare function markLooked(entries: MindEntry[], ids: string[], now?: string): MindEntry[];
export declare function markUsed(entries: MindEntry[], id: string, now?: string): MindEntry[];
export declare function advanceMind(entries: MindEntry[], now?: number): MindEntry[];
export declare function pruneMind(entries: MindEntry[], now?: number): MindEntry[];
