import type { StarfieldGalaxyView, StarfieldPlanetView, StarfieldStarView } from './starfield.js';
import type { EventRecord } from '../../memory/events.js';
import type { Impression, TermEntry } from '../../memory/people_belief.js';
import type { RelationState } from '../../memory/people.js';
import type { ReasoningEntry } from '../../memory/reasoning.js';
import type { DailyDiaryEntry } from '../../memory/daily_diary.js';
import type { KnowledgeEntry } from '../../core/learn.js';
export type StarDraft = Omit<StarfieldStarView, 'rank' | 'trank'> & {
    rank?: number;
    trank?: number;
};
export declare const REASON_LABELS: Record<string, string>;
export declare function clip(text: string, max?: number): string;
export declare function dayOf(at: string): string;
export declare function safe<T>(degraded: string[], label: string, fn: () => T, fallback: T): T;
export declare function rankStars(stars: StarDraft[], presorted?: boolean): StarfieldStarView[];
export declare function makePlanet(id: string, name: string, stars: StarDraft[], total: number, presorted?: boolean): StarfieldPlanetView | undefined;
export declare function makeGalaxy(id: string, name: string, planets: Array<StarfieldPlanetView | undefined>): StarfieldGalaxyView | undefined;
export declare function galaxyList(items: Array<StarfieldGalaxyView | undefined>): StarfieldGalaxyView[];
export declare function moonList(...items: Array<string | undefined>): string[];
export declare function starDraft(id: string, name: string, source: string, at: string, weight: number, extra?: Partial<StarDraft>): StarDraft;
export declare function eventStars(events: EventRecord[], now: Date): StarDraft[];
export declare function chatStars(page: Array<{
    id: string;
    at: string;
    role: 'user' | 'persona';
    text: string;
    src?: 'wake';
    attachments?: unknown[];
}>, now: Date): StarDraft[];
export declare function objectiveStars(rows: Array<{
    id: string;
    at: string;
    kind: string;
    text: string;
    source: string;
}>, now: Date): StarDraft[];
export declare function reasoningStars(rows: ReasoningEntry[], now: Date): StarDraft[];
export declare function diaryStars(entries: DailyDiaryEntry[], now: Date): StarDraft[];
export declare function knowledgePlanets(entries: KnowledgeEntry[], now: Date): Array<StarfieldPlanetView | undefined>;
export declare function stateStars(keys: Array<{
    key: string;
    value: string;
    at: string;
    confidence?: number;
    version?: number;
}>, now: Date): StarDraft[];
export declare function mindStars(memory: {
    mind: Array<{
        id: string;
        kind: string;
        text: string;
        heat: 'hot' | 'warm' | 'cold';
        hits: number;
        lastAt: string;
        why: string;
        supersededBy?: string;
        settled?: boolean;
    }>;
} | undefined): Array<StarfieldPlanetView | undefined>;
export declare function impressionStars(card: {
    impressions: Impression[];
    terms: TermEntry[];
} | undefined): Array<StarfieldPlanetView | undefined>;
export declare function relationStars(relation: RelationState | undefined): StarfieldStarView[];
export declare function todoStars(memory: {
    todos: Array<{
        id: string;
        text: string;
        why: string;
        weight: number;
        lastAt: string;
        dueAt?: string;
        state: 'open' | 'expired' | 'closed';
    }>;
    drafts: Array<{
        id: string;
        text: string;
        at: string;
        dueAt?: string;
        askedAt?: string;
        quote?: string;
    }>;
} | undefined): StarfieldStarView[];
