export type CardBackfillState = 'idle' | 'running' | 'done' | 'paused' | 'error';
export interface CardBackfillStatus {
    status: CardBackfillState;
    processed: number;
    candidates: number;
    cards: number;
    skipped: number;
    cursorAt: string;
    lastBatchAt?: string;
    lastError?: string;
    total?: number;
    percent?: number;
}
export interface CardBackfill {
    status(): CardBackfillStatus;
    tick(): Promise<'done' | 'skipped'>;
    run(): Promise<CardBackfillStatus>;
    pause(): void;
    reset(): void;
    stop(): void;
}
