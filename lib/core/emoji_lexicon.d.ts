export interface EmojiLexiconEntry {
    key: string;
    meaning: string;
    misread?: string;
}
export declare const EMOJI_LEXICON: EmojiLexiconEntry[];
export declare function emojiLexiconText(): string;
