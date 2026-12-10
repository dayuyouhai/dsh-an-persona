export declare const EPISODE_MAX_CHARS = 8000;
export declare const EPISODE_MAX_MESSAGES = 50;
export declare const EPISODE_OVERLAP_MESSAGES = 1;
export interface EpisodeWindow {
    text: string;
    hash: string;
    atStart: string;
    atEnd: string;
    ids: string[];
    personId: string | null;
}
export declare function episodeIndexOf(conversationId: string, chunkId: string): number;
export declare function sliceEpisodeWindows(rows: Array<Record<string, unknown>>): EpisodeWindow[];
