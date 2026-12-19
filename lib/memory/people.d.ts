import { type EventRecord } from './events.js';
import { type Gender } from '../core/gender.js';
import { type FactQuote, type Impression, type ImpressionKind, type TermEntry } from './people_belief.js';
export declare const BASE_FAMILIARITY = 0.2;
export type RelationStage = '陌生' | '认识' | '熟' | '亲近' | '僵';
export interface RelationState {
    familiarity: number;
    closeness: number;
    trust: number;
    tension: number;
    stage: RelationStage;
    why: string;
    at: string;
}
export declare const DEFAULT_RELATION: RelationState;
export interface PeopleCard {
    who: string;
    owner: boolean;
    name: string;
    gender: Gender;
    label?: string;
    sources?: string[];
    role: string;
    relation: RelationState;
    impressions: Impression[];
    facts?: import('./fact_view.js').FactViewEntry[];
    terms: TermEntry[];
    selfTerms: TermEntry[];
    selfRefs: TermEntry[];
    firstSeen: string;
    lastAt: string;
    eventCount: number;
    topics: Array<{
        term: string;
        count: number;
    }>;
    arc: string[];
}
export interface PeopleBase {
    who: string;
    owner?: boolean;
    name: string;
    role: string;
    gender?: unknown;
    terms?: Array<string | TermEntry>;
    selfTerms?: Array<string | TermEntry>;
    selfRefs?: Array<string | TermEntry>;
    relation?: Partial<RelationState>;
    impressions?: Impression[];
}
export interface RelationScore {
    closeness: number;
    trust: number;
    tension: number;
    why: string;
}
export declare function familiarityOf(card: Pick<PeopleCard, 'who'>, events: EventRecord[], now?: number, personOf?: (who: string) => string): number;
export declare function stageOf(relation: Pick<RelationState, 'familiarity' | 'closeness' | 'trust' | 'tension'>, owner?: boolean): RelationStage;
export declare function nextRelation(current: RelationState, score: RelationScore, owner?: boolean, ownerCloseness?: number): RelationState;
export declare function normalizeRelationScore(input: unknown): RelationScore | undefined;
export declare function applyConsolidation(card: PeopleCard, input: {
    relation?: RelationScore;
    impressions?: Array<{
        kind: ImpressionKind;
        text: string;
        why: string;
        weight: number;
        replaces?: string;
        quotes?: FactQuote[];
    }>;
    closes?: string[];
    terms?: Array<{
        text: string;
        why: string;
        replaces?: string;
    }>;
    selfTerms?: Array<{
        text: string;
        why: string;
        replaces?: string;
    }>;
    dropTerms?: string[];
    dropSelfTerms?: string[];
    selfRefs?: Array<{
        text: string;
        why: string;
        replaces?: string;
    }>;
    dropSelfRefs?: string[];
    confirmed?: string[];
    basedOn?: string[];
    ownerCloseness?: number;
}): {
    card: PeopleCard;
    changed: boolean;
    notes: string[];
};
export declare function createCard(base: PeopleBase): PeopleCard;
export declare function buildCard(base: PeopleCard, events: EventRecord[], now?: number, arcSize?: number, personOf?: (who: string) => string): PeopleCard;
export declare function sortCards(cards: PeopleCard[]): PeopleCard[];
export declare function mergeOwnerPatch(card: PeopleCard, patch: unknown): PeopleCard | undefined;
