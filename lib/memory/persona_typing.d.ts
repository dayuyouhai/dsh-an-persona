import { type PersonaTyping, type TypingKey } from './presets.js';
export declare function typingIds(typing: PersonaTyping, key: TypingKey): string[];
export declare function typingLabels(typing: PersonaTyping): string[];
export declare function validateTypingSelections(typing: PersonaTyping): string | null;
export declare function typingLines(typing: PersonaTyping): string[];
