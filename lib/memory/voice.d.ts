export declare const VOICE_WINDOW = 60;
export interface VoiceSample {
    at: string;
    role: 'user' | 'persona';
    text: string;
}
export interface VoiceTic {
    text: string;
    hits: number;
    excess: number;
    window: number;
}
export declare function voiceTicLine(samples: VoiceSample[]): string;
