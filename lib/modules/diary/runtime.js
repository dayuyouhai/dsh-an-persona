import { setupDailyDiary } from './daily_diary_wiring.js';
import { setupDaySummary } from './day_summary_wiring.js';
import { disabledDailyDiary, disabledDaySummary } from './disabled.js';
import { createDayMaterialContext } from './day_material.js';
export function setupDiaryModule(deps) {
    if (!deps.enabled)
        return { daySummary: disabledDaySummary(), diary: disabledDailyDiary() };
    const context = createDayMaterialContext(deps.dayMaterial);
    return {
        daySummary: setupDaySummary({ ...deps.daySummary, context }),
        diary: setupDailyDiary({ ...deps.diary, context }),
    };
}
