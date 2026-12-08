export interface GatingInput {
    text: string;
    mentions: boolean;
    fromSelf: boolean;
    wake?: boolean;
}
export type GatingRule = 'inactive' | 'self' | 'wake' | 'mention' | 'not-addressed';
export interface GatingDecision {
    passed: boolean;
    rule: GatingRule;
    reason?: string;
}
export interface GatingOptions {
    active: boolean;
}
export declare function decide(input: GatingInput, options: GatingOptions): GatingDecision;
