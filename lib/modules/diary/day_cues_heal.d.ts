import type { InferPort } from '../../llm/gateway.js';
import type { EventLog } from '../../memory/events.js';
import type { DaySummaryStore } from '../../memory/day_summary.js';
import { type DayCuesStatus } from '../../memory/day_cues.js';
import type { DayCueAskStore, DayCueFailureStore } from '../../memory/day_cue_store.js';
import { type FactLabelStore } from '../../memory/fact_labels.js';
import type { DayCueSearch } from '../../memory/day_cue_search.js';
export interface DayCuesHealDeps {
    infer: InferPort;
    events: Pick<EventLog, 'all'>;
    store: DaySummaryStore;
    asks: DayCueAskStore;
    failures: DayCueFailureStore;
    factLabels: FactLabelStore;
    searchDayDates: DayCueSearch;
    onProblem?: (msg: string) => void;
    now?: () => number;
    pauseWaitMs?: number;
}
type StepResult = 'done' | 'skipped' | 'unavailable' | 'paused';
export declare function pruneGenericCues(store: Pick<DaySummaryStore, 'list' | 'put'>): number;
export declare function createDayCuesHeal(deps: DayCuesHealDeps): {
    status: () => DayCuesStatus;
    tick: () => Promise<"done" | "skipped">;
    run: (stop?: boolean) => DayCuesStatus;
    processOne: () => Promise<StepResult>;
    pruneGenericCues: typeof pruneGenericCues;
};
export {};
