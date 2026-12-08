export type Gender = 'male' | 'female' | 'none';
export declare const PRONOUN: Record<Gender, string>;
export declare const GENDER_VALUES: readonly Gender[];
export declare function normalizeGender(value: unknown): Gender;
export declare function pronounOf(value: unknown): string;
export declare function genderFromText(value: string): Gender | undefined;
