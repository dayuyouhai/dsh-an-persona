export interface WorldGoRaw {
    go?: string;
    doing?: string;
}
export declare function parseWorldGoRaw(raw: unknown): WorldGoRaw | undefined;
export declare function parseIslandRaw(raw: unknown): {
    clues: unknown[];
} | undefined;
