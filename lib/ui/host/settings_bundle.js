import { DIARY_DEFAULTS } from '../../config/schema.js';
import { createSettingsStore } from '../../config/settings.js';
import { createContextWindowStore } from './context_settings.js';
import { createWakeSettingsStore } from './wake_settings.js';
import { createLifeSettingsStore } from './life_settings.js';
import { createDiarySettingsStore } from './diary_settings.js';
import { BACKUP_SETTINGS_DEFAULTS, createBackupSettingsStore } from './backup_settings.js';
import { createDriftSettingsStore } from './drift_settings.js';
import { createTicSettingsStore } from './tic_settings.js';
import { createVisionSettingsStore } from './vision_settings.js';
import { createLearnAutoSettingsStore } from './learn_settings.js';
import { createWeatherSettingsStore } from './weather_settings.js';
import { createRejectSettingsStore } from './reject_settings.js';
import { createRejectStatsStore } from './reject_stats.js';
import { createReplySettingsStore } from './reply_settings.js';
import { createSearchRoundsStore } from './search_settings.js';
export function createSettingsBundle(deps) {
    const settings = createSettingsStore(deps.dataDir, (message) => deps.note(message));
    const contextWindow = createContextWindowStore({ settings });
    const wakeSettings = createWakeSettingsStore({
        settings,
        ledger: deps.ledger,
        fallback: deps.config.wake,
    });
    const lifeSettings = createLifeSettingsStore({ settings, fallback: deps.config.life });
    const diarySettings = createDiarySettingsStore({ settings, fallback: DIARY_DEFAULTS });
    const backupSettings = createBackupSettingsStore({
        settings,
        fallback: { ...BACKUP_SETTINGS_DEFAULTS },
    });
    const visionSettings = createVisionSettingsStore({ settings });
    const driftSettings = createDriftSettingsStore({ settings });
    const ticSettings = createTicSettingsStore({ settings });
    const learnSettings = createLearnAutoSettingsStore({ settings });
    const weatherSettings = createWeatherSettingsStore({ settings });
    const rejectSettings = createRejectSettingsStore({ settings });
    const rejectStats = createRejectStatsStore({ ledger: deps.ledger });
    const replySettings = createReplySettingsStore({ settings, ledger: deps.ledger });
    const searchRounds = createSearchRoundsStore({ settings });
    const retrieval = {
        vectorQuota: () => searchRounds.current().vectorQuota,
        evidenceMax: () => searchRounds.current().evidenceMax,
        objectRouter: () => searchRounds.current().objectRouter,
        objectAutoBuild: true,
    };
    const remindPolicy = () => {
        const wake = wakeSettings.current();
        return { gapMs: wake.remindGapMinutes * 60_000, maxTimes: wake.remindMaxTimes };
    };
    return { settings, contextWindow, wakeSettings, lifeSettings, diarySettings, backupSettings, driftSettings, ticSettings, visionSettings, remindPolicy, learnSettings, weatherSettings, rejectSettings, rejectStats, replySettings, searchRounds, retrieval };
}
