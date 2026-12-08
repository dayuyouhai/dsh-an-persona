export interface ConstitutionParts {
    lawText: string;
    must: string;
    forbid: string;
    context: string[];
    personLines: string[];
    relation: string[];
    self: string;
    active: boolean;
    kind: 'owner' | 'guest' | 'public' | 'person';
    life?: string;
    setting: string;
    growth: string;
}
export declare function renderLaw(lines: readonly string[]): string;
export declare function renderConstitution(parts: ConstitutionParts): string;
