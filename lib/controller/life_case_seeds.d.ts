import type { LifeQueueItem, LifeState } from '../core/life.js';
import type { LifeCaseCandidate } from '../core/life_triage.js';
export interface LifeCaseSources {
    queue(state?: LifeState): LifeQueueItem[];
}
export interface LifeCaseSelection {
    candidates: LifeCaseCandidate[];
    eligible: string[];
    scanned: string[];
}
export declare function selectLifeCaseCandidates(state: LifeState | undefined, sources: LifeCaseSources): LifeCaseSelection;
