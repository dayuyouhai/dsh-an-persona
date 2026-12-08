import { type Gender } from '../core/gender.js';
export type PersonaGender = Gender;
export interface PersonaTyping {
    emoji: string | null;
    particle: string | null;
    punct: string | null;
    message: string | null;
    action: string | null;
}
export interface PersonaSelections {
    identity: string | null;
    personality: string | null;
    traits: string[];
    voice: string | null;
    accent: string | null;
    quirks: string[];
    typing: PersonaTyping;
    blind: string | null;
    relation: string | null;
    stance: string | null;
    value: string | null;
}
export interface PersonaLife {
    home: string;
    places: string[];
    habit: string;
}
export declare const DEFAULT_PERSONA_LIFE: PersonaLife;
export interface PersonaProfile {
    name: string;
    gender: PersonaGender;
    age: number | null;
    selections: PersonaSelections;
    must: string;
    forbid: string;
    life: PersonaLife;
}
export declare const GENDER_LABEL: Record<PersonaGender, string>;
export declare const SELECTION_KEYS: readonly ["identity", "relation", "stance", "personality", "traits", "voice", "accent", "quirks", "typing", "value", "blind"];
export declare const TYPING_KEYS: readonly ["emoji", "particle", "punct", "message", "action"];
export type SelectionKey = (typeof SELECTION_KEYS)[number];
export type TypingKey = (typeof TYPING_KEYS)[number];
export type PersonaIdentity = Pick<PersonaProfile, 'name' | 'gender' | 'age' | 'selections' | 'must' | 'forbid'>;
export declare function emptyTyping(): PersonaTyping;
export declare function emptySelections(): PersonaSelections;
export declare function defaultProfile(): PersonaProfile;
export declare function initialProfile(): PersonaProfile;
export declare function normalizePersonaLife(input: unknown): PersonaLife;
export declare function normalizeProfile(input: unknown): PersonaProfile;
export declare function profileIdentityLine(profile: PersonaProfile): string;
export declare function profileSelfLine(profile: PersonaProfile): string;
export declare function profileLifeLine(profile: PersonaProfile): string;
export declare function hasSelection(selections: PersonaSelections): boolean;
