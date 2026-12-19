import type { InferPort } from '../../llm/gateway.js';
import { type DaySummaryEntry, type DaySummaryStore } from '../../memory/day_summary.js';
import type { EventLog } from '../../memory/events.js';
import type { DayMaterialContext } from './day_material.js';
export interface DaySummaryWriterDeps {
    infer: InferPort;
    events: Pick<EventLog, 'all'>;
    store: DaySummaryStore;
    weather?: (date: string) => string | undefined;
    context?: (from: string, to: string) => DayMaterialContext;
    now?: () => Date;
    onProblem?: (message: string) => void;
    onTrace?: (trace: DaySummaryTrace) => void;
}
export interface DaySummaryTrace {
    date: string;
    kind?: 'day' | 'section';
    system: string;
    user: string;
    raw: string;
    ms: number;
}
export type DaySummaryWriteResult = {
    kind: 'keep';
    entry: DaySummaryEntry;
    raw: string;
} | {
    kind: 'empty';
} | {
    kind: 'error';
    code: string;
    message: string;
    raw?: string;
};
export interface DaySectionRequest {
    date: string;
    from: string;
    to: string;
    eventIds: string[];
    mind?: string[];
    session?: string;
    newPeople?: string[];
    moments?: string[];
    life?: string[];
    island?: string[];
}
export interface DaySummaryWriter {
    write(date: string): Promise<DaySummaryWriteResult>;
    writeSection(input: DaySectionRequest): Promise<DaySummaryWriteResult>;
    writeFinal(date: string): Promise<DaySummaryWriteResult>;
}
export declare function createDaySummaryWriter(deps: DaySummaryWriterDeps): DaySummaryWriter;
