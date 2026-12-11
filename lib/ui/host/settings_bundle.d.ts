import type { PersonaConfig } from '../../config/schema.js';
import type { createLedger } from '../../memory/db/ledger.js';
export interface SettingsBundleDeps {
    dataDir: string;
    note: (message: string) => void;
    ledger: ReturnType<typeof createLedger>;
    config: PersonaConfig;
}
export type SettingsBundle = ReturnType<typeof createSettingsBundle>;
export declare function createSettingsBundle(deps: SettingsBundleDeps): {
    settings: import("../../core/settings.js").SettingsStore;
    contextWindow: import("./context_settings.js").ContextWindowStore;
    wakeSettings: import("./wake_settings.js").WakeSettingsStore;
    lifeSettings: import("./life_settings.js").LifeSettingsStore;
    diarySettings: import("./diary_settings.js").DiarySettingsStore;
    backupSettings: import("./backup_settings.js").BackupSettingsStore;
    driftSettings: import("./drift_settings.js").DriftSettingsStore;
    ticSettings: import("./tic_settings.js").TicSettingsStore;
    visionSettings: import("./vision_settings.js").VisionSettingsStore;
    remindPolicy: () => {
        gapMs: number;
        maxTimes: number;
    };
    learnSettings: import("./learn_settings.js").LearnAutoSettingsStore;
    weatherSettings: import("./weather_settings.js").WeatherSettingsStore;
    rejectSettings: import("./reject_settings.js").RejectSettingsStore;
    rejectStats: import("./reject_stats.js").RejectStatsStore;
    replySettings: import("./reply_settings.js").ReplySettingsStore;
    searchRounds: import("./search_settings.js").SearchRoundsStore;
    retrieval: {
        vectorQuota: () => number;
        evidenceMax: () => number;
        objectRouter: () => "off" | "shadow" | "on";
        objectAutoBuild: boolean;
    };
};
