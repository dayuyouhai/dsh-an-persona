import type { PersonaApiDeps } from './api_contract.js';
export declare function catalogMeta(): {
    version: string;
    noPresets: boolean;
    blankAllowed: boolean;
    agePolicy: string;
    slots: import("../../memory/persona_catalog_types.js").CompositionSlot[];
    counts: {
        identity: number;
        personality: number;
        traits: number;
        voice: number;
        accent: number;
        stance: number;
        quirks: number;
        typing: number;
        quirkExamples: number;
        blind: number;
        relation: number;
        values: number;
    };
};
export declare function catalogSnapshot(): {
    catalog: import("../../memory/persona_catalog_types.js").PersonaCatalog;
};
export declare function personaSettingsSnapshot(deps: PersonaApiDeps): {
    reject: import("../../config/reject.js").RejectSettings;
    rejectStats: import("./reject_stats.js").RejectStatsView;
    reply: import("../../config/reply.js").ReplySettings;
    mindStatus?: import("./api_contract_views.js").MindStatusView | undefined;
    persona: {
        profile: import("../../memory/presets.js").PersonaProfile;
        catalog: {
            version: string;
            noPresets: boolean;
            blankAllowed: boolean;
            agePolicy: string;
            slots: import("../../memory/persona_catalog_types.js").CompositionSlot[];
            counts: {
                identity: number;
                personality: number;
                traits: number;
                voice: number;
                accent: number;
                stance: number;
                quirks: number;
                typing: number;
                quirkExamples: number;
                blind: number;
                relation: number;
                values: number;
            };
        };
        version: number | null;
        peripheral: Record<string, number>;
        disposition: import("../../memory/disposition.js").DispositionReading;
        history: ReturnType<typeof import("../../memory/persona_history.js").historyRows>;
        growth: import("../../memory/growth.js").GrowthEntry[];
        observations: import("../../memory/drift.js").ObservationView[];
        growthSnapshots: import("../../memory/growth.js").GrowthSnapshotView[];
    };
    wake: import("../../config/schema.js").WakeSettings;
    search: {
        dayCues?: import("../../memory/day_cues.js").DayCuesStatus | undefined;
        maxRounds: number;
        evidenceMin: number;
        evidenceMax: number;
        objectRouter: "off" | "shadow" | "on";
        mode: import("../../core/search_mode.js").SearchMode;
        model: {
            state: string;
            reason?: string;
            dim: number;
        };
        indexes: Array<{
            scope: string;
            count: number;
            builtAt?: string;
            bytes: number;
        }>;
        building?: {
            scope: string;
            done: number;
            total: number;
            reused: number;
        };
        pruning?: boolean;
        pruneError?: string;
        queue?: {
            pending: number;
            lastSeq: number;
            checkpoint: number;
            dead: number;
        };
        lastSyncMs?: number;
        source?: {
            sourceId: string;
            runtimeKey: string;
            provider: "local" | "api";
            dim: number;
        };
    };
    backup: {
        settings: {
            dir: string;
            autoDays: number;
            keep: number;
        };
        lastAutoAt: string | undefined;
        backups: Array<{
            id: string;
            at: string;
            reason: string;
            scope: string;
            fileCount: number;
            totalBytes: number;
        }>;
        nextAutoAt: string;
    };
    drift: import("../../memory/drift.js").DriftSettings;
    tic: import("../../core/tic.js").TicSettings;
    tics: import("../../core/tic.js").TicEntry[];
    ticSnapshots: import("../../core/tic.js").TicSnapshotView[];
    diary: import("../../config/schema.js").DiarySettings;
    weather: import("../../config/weather.js").WeatherSettings;
    weatherStatus: {
        enabled: boolean;
        mode: string;
        city: string;
        district: string;
        text: string;
        cacheState: string;
        fetchedAt?: string;
        error?: string;
    } | undefined;
    life: import("../../config/life.js").LifeSettings;
    lifeStats: import("./life_api.js").LifePanelStats | undefined;
};
export declare function wakeSettingsSnapshot(deps: PersonaApiDeps): {
    wake: import("../../config/schema.js").WakeSettings;
    stats: import("./api_contract_views.js").WakeStatsView;
};
export declare function searchView(deps: PersonaApiDeps): {
    dayCues?: import("../../memory/day_cues.js").DayCuesStatus | undefined;
    maxRounds: number;
    evidenceMin: number;
    evidenceMax: number;
    objectRouter: "off" | "shadow" | "on";
    mode: import("../../core/search_mode.js").SearchMode;
    model: {
        state: string;
        reason?: string;
        dim: number;
    };
    indexes: Array<{
        scope: string;
        count: number;
        builtAt?: string;
        bytes: number;
    }>;
    building?: {
        scope: string;
        done: number;
        total: number;
        reused: number;
    };
    pruning?: boolean;
    pruneError?: string;
    queue?: {
        pending: number;
        lastSeq: number;
        checkpoint: number;
        dead: number;
    };
    lastSyncMs?: number;
    source?: {
        sourceId: string;
        runtimeKey: string;
        provider: "local" | "api";
        dim: number;
    };
};
export declare function searchSnapshot(deps: PersonaApiDeps): {
    search: {
        dayCues?: import("../../memory/day_cues.js").DayCuesStatus | undefined;
        maxRounds: number;
        evidenceMin: number;
        evidenceMax: number;
        objectRouter: "off" | "shadow" | "on";
        mode: import("../../core/search_mode.js").SearchMode;
        model: {
            state: string;
            reason?: string;
            dim: number;
        };
        indexes: Array<{
            scope: string;
            count: number;
            builtAt?: string;
            bytes: number;
        }>;
        building?: {
            scope: string;
            done: number;
            total: number;
            reused: number;
        };
        pruning?: boolean;
        pruneError?: string;
        queue?: {
            pending: number;
            lastSeq: number;
            checkpoint: number;
            dead: number;
        };
        lastSyncMs?: number;
        source?: {
            sourceId: string;
            runtimeKey: string;
            provider: "local" | "api";
            dim: number;
        };
    };
};
