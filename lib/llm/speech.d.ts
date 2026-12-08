export declare function isMindEcho(mind: string | undefined, messages: string[]): boolean;
export declare function hasBridge(text: string): boolean;
export declare const WAKE_ANCHOR_STALE_MS: number;
export declare function hasWakeAnchor(messages: string[], anchors: Array<string | undefined>): boolean;
export declare function isStaleWakeEntry(entry: {
    lastAt?: string;
    firstAt?: string;
}, now: number, windowMs?: number): boolean;
