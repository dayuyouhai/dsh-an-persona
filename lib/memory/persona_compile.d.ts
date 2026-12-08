import { type PersonaProfile, type PersonaSelections, type SelectionKey } from './presets.js';
import type { ContextKind } from './persona_context.js';
import type { TicEntry } from '../core/tic.js';
export interface CompileIssue {
    axis: SelectionKey;
    id: string;
    reason: string;
}
export interface CompiledPersona {
    text: string;
    lines: string[];
    warnings: string[];
    issues: CompileIssue[];
    selectedCount: number;
}
export declare function validateSelections(input: PersonaSelections): {
    ok: true;
} | {
    ok: false;
    error: string;
};
export declare function compilePersona(profile: PersonaProfile, context?: ContextKind, learnedTics?: TicEntry[]): CompiledPersona;
export declare function profileSettingLine(profile: PersonaProfile, context?: ContextKind, learnedTics?: TicEntry[]): string;
export declare function quirkExamplesOf(profile: PersonaProfile): string[];
export declare function profileCompositionLine(profile: PersonaProfile): string;
export declare function profileSummary(profile: PersonaProfile): string;
