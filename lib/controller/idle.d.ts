export interface IdleGateDeps {
    lastTalkAt: () => string | undefined;
    idleMinutes: () => number;
    now?: () => number;
}
export declare function createIdleGate(deps: IdleGateDeps): () => boolean;
export declare function createChatIdleGate(chat: {
    recent(limit: number): Array<{
        at: string;
    }>;
}, settings: {
    current(): {
        idleMinutes: number;
    };
}, now?: () => number): () => boolean;
