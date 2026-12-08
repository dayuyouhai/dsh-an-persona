import type { DailyDiaryWiring, DailyDiaryWiringDeps } from './daily_diary_wiring.js';
import type { DaySummaryWiring, DaySummaryWiringDeps } from './day_summary_wiring.js';
import { type DayMaterialDeps } from './day_material.js';
export interface DiaryModuleDeps {
    enabled: boolean;
    dayMaterial: DayMaterialDeps;
    daySummary: Omit<DaySummaryWiringDeps, 'context'>;
    diary: Omit<DailyDiaryWiringDeps, 'context'>;
}
export interface DiaryModule {
    daySummary: DaySummaryWiring;
    diary: DailyDiaryWiring;
}
export declare function setupDiaryModule(deps: DiaryModuleDeps): DiaryModule;
