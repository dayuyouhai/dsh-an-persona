export interface PersonaLawRule {
    id: string;
    text: string;
}
export interface PersonaLaw {
    rules: PersonaLawRule[];
}
export declare const DEFAULT_LAW: PersonaLaw;
export declare function cloneLaw(law: PersonaLaw): PersonaLaw;
export declare function lawProblems(law: PersonaLaw): string[];
export declare function renderRules(law: PersonaLaw): string[];
