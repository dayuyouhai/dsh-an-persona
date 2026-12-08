import { type PersonaPeripheral } from './persona_state.js';
import type { SubjectiveLog, SubjectiveRecord } from './subjective.js';
export type Disposition = PersonaPeripheral;
export interface DispositionReading extends Disposition {
    why: string;
    at: string;
}
export declare const DISPOSITION_KEYS: readonly ["initiative", "warmth", "curiosity"];
export type Band = 'low' | 'mid' | 'high';
export declare function bandOf(value: number): Band;
export interface DispositionEffect {
    warmth: 'hold' | 'soft' | 'plain';
    askMax: number;
    lookupRounds: number;
    initiativeFactor: number;
}
export declare function dispositionEffect(disposition: Disposition): DispositionEffect;
export declare function normalizeScore(input: unknown): (Disposition & {
    why: string;
}) | undefined;
export declare function nextDisposition(current: Disposition, score: Disposition, defaults?: Disposition): Disposition;
export declare function readDisposition(current: Record<string, SubjectiveRecord>): DispositionReading;
export declare function writeDisposition(log: SubjectiveLog, previous: Disposition, next: Disposition, why: string, basedOn: string[]): boolean;
