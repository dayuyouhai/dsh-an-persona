import { type DaySummaryStore } from '../../memory/day_summary.js';
import type { EventLog } from '../../memory/events.js';
import type { DaySectionRequest } from './day_summary_writer.js';
import type { InferPort } from '../../llm/gateway.js';
import type { DayMaterialContext } from './day_material.js';
import { type DayCuesHealDeps } from './day_cues_heal.js';
import type { DayCuesStatus } from '../../memory/day_cues.js';
export interface DaySummaryWiringDeps {
    infer: InferPort;
    events: Pick<EventLog, 'all'>;
    store: DaySummaryStore;
    enabled: () => boolean;
    beforeWrite?: () => Promise<void>;
    catchUpDays?: number;
    weather?: (date: string) => string | undefined;
    context?: (from: string, to: string) => DayMaterialContext;
    now?: () => number;
    onProblem?: (message: string) => void;
    onTrace?: (trace: {
        date: string;
        system: string;
        user: string;
        raw: string;
        ms: number;
    }) => void;
    cues?: Pick<DayCuesHealDeps, 'asks' | 'failures' | 'factLabels' | 'searchDayDates' | 'onProblem' | 'now'>;
}
export interface DaySummaryWiring {
    due(): string | undefined;
    write(date: string): Promise<void>;
    append(input: DaySegmentInput): void;
    appendBatch(events: Array<{
        id: string;
        at: string;
        from?: string;
        to?: string;
    }>, batch: {
        from: string;
        to: string;
        boundary?: string;
    }): void;
    cuesStatus(): DayCuesStatus;
    cuesTick(): Promise<'done' | 'skipped'>;
    cuesRun(stop?: boolean): DayCuesStatus;
}
export interface DaySegmentInput extends Omit<DaySectionRequest, 'date'> {
    at: string;
    boundary?: string;
}
export declare function setupDaySummary(deps: DaySummaryWiringDeps): DaySummaryWiring;
