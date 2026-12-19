import type { PeopleRuntime } from '../../memory/people_runtime.js';
import type { SessionSummaryStore } from '../../memory/session_summary.js';
import type { LifeCaseStore } from '../../memory/life_case_store.js';
import type { MindService } from '../../controller/mind_service.js';
export interface DayMaterialContext {
    session?: string;
    mindLines?: string[];
    life?: string[];
    island?: string[];
    newPeople?: string[];
    moments?: string[];
}
export interface DayMaterialDeps {
    session?: Pick<SessionSummaryStore, 'get'>;
    mind: Pick<MindService, 'all'>;
    people: Pick<PeopleRuntime, 'cards'>;
    life?: Pick<LifeCaseStore, 'stepsOn'> & {
        read?: LifeCaseStore['read'];
    };
}
export declare function createDayMaterialContext(deps: DayMaterialDeps): (from: string, to: string) => DayMaterialContext;
export declare function dayBounds(date: string): {
    from: string;
    to: string;
};
