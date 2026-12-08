export interface CoverageTurn {
    at: string;
    role?: string;
}
export interface CoverageEvent {
    from?: string;
    to?: string;
    at?: string;
}
export interface ChatLine {
    id?: string;
    at: string;
    role: 'user' | 'persona';
    text: string;
}
export interface ChatPage {
    page(options: {
        limit: number;
        before?: string;
    }): {
        messages: ChatLine[];
        hasMore?: boolean;
    };
}
export interface PendingRun {
    entries: ChatLine[];
    previousAt: string;
    insideHole: boolean;
}
export declare function entriesFor(chat: ChatPage, limit: number, consolidatedAt: string): ChatLine[];
export declare function pendingRuns(entries: readonly ChatLine[], isPending: (at: string) => boolean, consolidatedAt: string): PendingRun[];
export declare function uncoveredRanges(turns: readonly ChatLine[], coveredTo: string, readTo: string): Array<{
    from: string;
    to: string;
}>;
export interface Coverage {
    to: string;
    turns: number;
}
export declare function coveredThrough(turns: readonly CoverageTurn[], events: readonly CoverageEvent[]): Coverage | undefined;
