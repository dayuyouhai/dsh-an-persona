import { type MindEntry } from '../memory/mind.js';
export interface WakeThought {
    id: string;
    text: string;
    why: string;
    kind: string;
    weight: number;
    hits: number;
    basedOn: string[];
    firstAt: string;
    lastAt?: string;
    distraction: boolean;
    background?: {
        text: string;
        why: string;
        hits: number;
        firstAt: string;
    };
    residue?: string;
}
export declare const DISTRACTION_RATE = 0.2;
export declare function selectThought(entries: MindEntry[], now: number, opts: {
    random: () => number;
    lastDistractedId?: string;
}): WakeThought | undefined;
export declare function selectSeeds(entries: MindEntry[], now: number, random: () => number, offset?: number): {
    a: MindEntry;
    b?: MindEntry;
} | undefined;
