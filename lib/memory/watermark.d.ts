import { type Ledger } from './db/ledger.js';
export type SegmentStatus = 'done' | 'nothing' | 'failed' | 'skipped';
export interface ConsolidationSegment {
    from: string;
    to: string;
    status: SegmentStatus;
    events: number;
    at: string;
    reason?: string;
}
export interface CoverageRange {
    from: string;
    to: string;
}
export interface SkippedRange extends CoverageRange {
    at: string;
}
export interface ConsolidationState {
    version: 1;
    lastAt: string;
    segments: ConsolidationSegment[];
    holes: CoverageRange[];
    holesAudited: boolean;
}
export interface AuditEvent {
    from?: string;
    to?: string;
    at?: string;
}
export interface AuditInput {
    entries: readonly {
        at: string;
        role?: string;
    }[];
    events: readonly AuditEvent[];
}
export interface Watermark {
    read(): ConsolidationState;
    lastAt(): string;
    holes(): CoverageRange[];
    audit(input: AuditInput): void;
    done(input: {
        from: string;
        to: string;
        events: number;
        uncovered?: CoverageRange[];
    }): void;
    failed(input: {
        from: string;
        to: string;
        reason: string;
    }): void;
    skip(input: {
        from: string;
        to: string;
        reason: string;
    }): void;
    skipped(): SkippedRange[];
    retrySkipped(): number;
    problems(): string[];
}
export declare function watermarkKeyOf(scope: string): string;
export declare function createWatermark(ledger: Ledger, now?: () => Date, key?: string): Watermark;
