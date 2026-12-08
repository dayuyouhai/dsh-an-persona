export declare const FACT_PREDICATE_IDS: readonly ["fact", "residence", "name", "birthday", "occupation", "allergy", "diet", "pet", "family", "preference"];
export type FactPredicate = (typeof FACT_PREDICATE_IDS)[number];
export type FactPolarity = 'positive' | 'negative';
export type FactModality = 'asserted' | 'possible' | 'conditional' | 'quoted';
export type FactSlotId = 'allergy' | 'diet' | 'birthday' | 'name' | 'city' | 'job' | 'pet' | 'family' | 'preference';
export interface FactExpr {
    predicate: FactPredicate;
    object: string;
    polarity: FactPolarity;
    modality: FactModality;
    evidence: string;
}
export interface FactSlot {
    slot: FactSlotId;
    value: string;
}
export type FactExprReason = 'expr_evidence_outside_quote' | 'expr_object_not_in_evidence' | 'expr_cue_missing' | 'expr_polarity' | 'expr_modality' | 'expr_echo' | 'fact_not_nominal';
export interface FactExprCheck {
    ok: boolean;
    reason?: FactExprReason;
    expr?: FactExpr;
    claim?: string;
    slot?: FactSlot;
}
export declare function slotIsSingle(slot: string): boolean;
export declare function parseFactExpr(raw: Record<string, unknown>): FactExpr | undefined;
export declare function parseFactExprJson(raw: string): FactExpr | undefined;
export declare function validateFactExpr(expr: FactExpr, quote: string, pronoun?: string): FactExprCheck;
export declare function renderFactExpr(expr: FactExpr, pronoun?: string): string;
export declare function needsNli(expr: FactExpr, claim: string, quote: string): boolean;
