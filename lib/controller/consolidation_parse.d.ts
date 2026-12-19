import { type Disposition } from '../memory/disposition.js';
import { type FactExpr } from '../memory/fact_expr.js';
import { type ImpressionKind } from '../memory/people_belief.js';
import { type RelationScore } from '../memory/people.js';
import { type SelfFactKey } from '../memory/fact_labels.js';
export declare function fillEntities(raw: string[], text: string): string[];
export declare function extractTerms(text: string): Array<{
    text: string;
    why: string;
    replaces?: string;
}>;
export declare function extractSelfTerms(text: string): Array<{
    text: string;
    why: string;
}>;
export declare function extractSelfRefs(text: string): Array<{
    text: string;
    why: string;
    replaces?: string;
}>;
export declare function extractDisposition(text: string): (Disposition & {
    why: string;
}) | undefined;
export declare function extractObserve(text: string): {
    text: string;
    why: string;
} | undefined;
export declare function extractRelation(text: string): RelationScore | undefined;
export interface ImpressionDraft {
    kind: ImpressionKind;
    text: string;
    why: string;
    weight: number;
    replaces?: string;
    quote?: string;
    action?: string;
    done?: string;
}
export declare function extractImpressions(text: string): ImpressionDraft[] | undefined;
export interface CommitmentDraft {
    text: string;
    why: string;
    weight: number;
    quote: string;
    action: string;
    done: string;
}
export declare function extractCommitments(text: string): CommitmentDraft[] | undefined;
export interface FactDraft {
    expr: FactExpr;
    why: string;
    weight: number;
    replaces?: string;
}
export declare function extractFacts(text: string): FactDraft[] | undefined;
export declare function extractConfirmed(text: string, known?: Array<{
    id: string;
}>): string[] | undefined;
export declare function extractCloses(text: string, known?: Array<{
    id: string;
    text: string;
}>): string[] | undefined;
export declare function extractGrowCloses(text: string, known?: Array<{
    id: string;
}>): string[] | undefined;
export declare function extractAdopts(text: string, known?: Array<{
    id: string;
}>): string[] | undefined;
export declare function extractTermCloses(text: string, known?: Array<{
    id: string;
}>): string[] | undefined;
export declare function extractSelfTermCloses(text: string, known?: Array<{
    id: string;
}>): string[] | undefined;
export declare function extractSelfRefCloses(text: string, known?: Array<{
    id: string;
}>): string[] | undefined;
export declare function extractPrefer(text: string): string | undefined;
export declare function extractOwn(text: string): {
    text: string;
    why: string;
} | undefined;
export declare function extractOwnSettled(text: string): boolean;
export interface SelfFactDraft {
    key: SelfFactKey;
    value: string;
    quote: string;
}
export declare function extractSelfFacts(text: string): SelfFactDraft[] | undefined;
