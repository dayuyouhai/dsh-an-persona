export declare function buildImagineScene(seeds: {
    a: string;
    b?: string;
}, mode: 'think' | 'show'): string[];
export interface NormalSceneInput {
    thread: {
        text: string;
        why: string;
        kind?: string;
        hits?: number;
        firstAt?: string;
        distraction?: boolean;
        background?: {
            text: string;
            why: string;
            hits?: number;
            firstAt?: string;
        };
        residue?: string;
    };
    minutes: number;
    now: number;
    recall: string[];
    lastScene?: {
        his?: string;
        mine?: string;
        at?: string;
    };
}
export declare function pickLastScene(messages: ReadonlyArray<{
    role: string;
    text: string;
    at?: string;
    src?: 'wake';
}>): {
    his?: string;
    mine?: string;
    at?: string;
} | undefined;
export declare function buildNormalScene(input: NormalSceneInput): string[];
