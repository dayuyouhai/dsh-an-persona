export interface SpeakUrgeInput {
    initiative: number;
    curiosity: number;
    warmth: number;
    closeness: number;
    traits: ReadonlyArray<string>;
    recentUserMessages: number;
    hasPending: boolean;
}
export declare function decideSpeakUrge(input: SpeakUrgeInput): number;
