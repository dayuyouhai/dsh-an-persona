export interface CallIntent {
    name: string;
    args?: Record<string, unknown>;
}
export type CallParse = {
    ok: true;
    intent: CallIntent;
} | {
    ok: false;
    error: string;
};
export declare function parseCallIntent(raw: unknown): CallParse;
