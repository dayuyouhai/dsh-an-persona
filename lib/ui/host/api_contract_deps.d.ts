import type { AdmittedImageRef, ImageAttachment, PromptAttachment } from '../../core/attachment.js';
import type { PersonaConfig } from '../../config/schema.js';
import type { ModelCapabilitySnapshot } from '../../core/model_capability.js';
import type { FactGuardApi } from './fact_audit_api.js';
import type { FactLabelStore } from '../../memory/fact_labels.js';
import type { DayCuesStatus } from '../../memory/day_cues.js';
import type { ControlApi } from './control_contract.js';
import type { Tracer } from '../../tracing/tracer.js';
import type { JsonlStore } from '../../memory/store.js';
import type { PersonaRuntime } from '../../memory/persona_runtime.js';
import type { PeopleRuntime } from '../../memory/people_runtime.js';
import type { AliasStore } from '../../memory/alias.js';
import type { AccountRegistry } from '../../core/subplugin.js';
import type { ObjectiveLog } from '../../memory/objective.js';
import type { ReasoningLog } from '../../memory/reasoning.js';
import type { SubjectiveLog } from '../../memory/subjective.js';
import type { DebugLog } from '../../memory/debug_log.js';
import type { ChatLog } from './chat_log.js';
import type { FileStore, StoredFile } from '../../memory/attachment_files.js';
import type { LearnApi } from '../../core/learn.js';
import type { TicApi } from '../../core/tic.js';
import type { LearnAutoApi } from '../../core/learn_auto.js';
import type { ContextWindowStore } from './context_settings.js';
import type { WakeSettingsStore } from './wake_settings.js';
import type { SearchRoundsStore } from './search_settings.js';
import type { DriftSettingsStore } from './drift_settings.js';
import type { TicSettingsStore } from './tic_settings.js';
import type { VisionSettingsStore } from './vision_settings.js';
import type { ModelSettingsStore } from '../../config/model_settings.js';
import type { ModelAssetsPort } from '../../memory/model_assets.js';
import type { SettingsStore } from '../../core/settings.js';
import type { ModelCatalogSnapshot } from '../../core/model_catalog.js';
import type { ColdSnapshot } from '../../memory/db/retention.js';
import type { DbBrowseApi } from '../../memory/db/browse.js';
import type { MaintenanceReport } from '../../memory/db/maintenance.js';
import type { DaySummaryStore } from '../../memory/day_summary.js';
import type { DiarySettingsStore } from './diary_settings.js';
import type { WeatherSettingsStore } from './weather_settings.js';
import type { DataDirSettings } from './data_dir_settings.js';
import type { LifeSettingsStore } from './life_settings.js';
import type { RejectSettingsStore } from './reject_settings.js';
import type { RejectStatsStore } from './reject_stats.js';
import type { ReplySettingsStore } from './reply_settings.js';
import type { ConsolidationView, FeedSummary, MemoryView, WakeStatsView } from './api_contract_views.js';
import type { SearchApi } from './api_contract_search.js';
import type { SubpluginsApi } from './api_contract_subplugins.js';
import type { UpdateApi } from '../../core/update_contract.js';
import type { HostAdmit } from '../../core/types.js';
export type { UpdateApi, UpdateSnapshot, UpdateState } from '../../core/update_contract.js';
export type PersonaApiDeps = import('../../kernel/contracts/http.js').KernelHttpDeps & {
    version: string;
    startedAt: string;
    config: PersonaConfig;
    dataDir: string;
    schemaLoaded: boolean;
    tracer: Tracer;
    store: JsonlStore;
    hostAdmit?: HostAdmit;
    dataDirSettings: DataDirSettings;
    update?: UpdateApi;
    backup: {
        view(): {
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
        save(patch: unknown): {
            ok: boolean;
            error?: string;
            settings?: {
                dir: string;
                autoDays: number;
                keep: number;
            };
        };
        create(): {
            id: string;
            at: string;
            reason: string;
            scope: string;
            fileCount: number;
            totalBytes: number;
        };
        restore(id: string, scope: string): {
            safetyId: string;
            restored: number;
            missing: number;
        };
        verify(id: string): string[];
        remove(id: string): boolean;
    };
    openBrowser?: (url: string) => boolean;
    pickFolder?: (title?: string) => Promise<{
        dir?: string;
        reason?: string;
    }>;
    persona: PersonaRuntime;
    people: PeopleRuntime;
    facts?: import('../../memory/fact_view.js').FactView;
    factLedger?: import('../../memory/fact_ledger.js').FactLedger;
    aliases: AliasStore;
    accounts: AccountRegistry;
    objective: ObjectiveLog;
    subjective: SubjectiveLog;
    reasoning?: ReasoningLog;
    chat: ChatLog;
    lastChannel?: {
        mark(scope: string): void;
    };
    files: FileStore;
    describeImage?: (bytes: Uint8Array, mime: string, name: string) => Promise<string | undefined>;
    learn: LearnApi;
    learnAuto: LearnAutoApi;
    debug: DebugLog;
    context: ContextWindowStore;
    wakeSettings: WakeSettingsStore;
    rejectSettings: RejectSettingsStore;
    rejectStats: RejectStatsStore;
    replySettings: ReplySettingsStore;
    lifeSettings?: LifeSettingsStore;
    life?: import('./life_api.js').LifePanelApi;
    mindStatus?: () => import('./api_contract_views.js').MindStatusView;
    diarySettings: DiarySettingsStore;
    weatherSettings: WeatherSettingsStore;
    districtLocator?: {
        locate(lat: number, lon: number, hintCity: string): Promise<{
            city: string;
            district: string;
        } | undefined>;
    };
    weather?: {
        status(): {
            enabled: boolean;
            mode: string;
            city: string;
            district: string;
            text: string;
            cacheState: string;
            fetchedAt?: string;
            error?: string;
        };
        refreshNow?(): Promise<void>;
    };
    day?: DaySummaryStore;
    searchRounds?: SearchRoundsStore;
    driftSettings: DriftSettingsStore;
    ticSettings?: TicSettingsStore;
    tic?: TicApi;
    observation: {
        keep(text: string): {
            ok: true;
        } | {
            ok: false;
            error: string;
        };
        reject(text: string): {
            ok: true;
        } | {
            ok: false;
            error: string;
        };
    };
    visionSettings: VisionSettingsStore;
    modelSettings: ModelSettingsStore;
    modelCatalog: () => Promise<ModelCatalogSnapshot>;
    factGuard?: FactGuardApi;
    factLabels?: FactLabelStore;
    dayCues?: {
        status(): DayCuesStatus;
        run(stop?: boolean): DayCuesStatus;
    };
    calibration?: import('./calibration.js').CalibrationApi;
    cardAudit?: import('./card_audit_routes.js').CardAuditDeps;
    modelAssets?: ModelAssetsPort;
    settingsStore: SettingsStore;
    control?: ControlApi;
    search: SearchApi;
    loop: () => {
        running: boolean;
        via: string;
    };
    wake: () => WakeStatsView;
    consolidation?: () => ConsolidationView;
    consolidationRetry?: () => Promise<{
        retried: number;
        holes: number;
        started: boolean;
    }>;
    pipeline: () => {
        state: string;
        recentSpeaks: number;
        lastTraceId: string | null;
    };
    mindDebug: (mode: 'normal' | 'imagine') => Promise<{
        ok: boolean;
        spoke: boolean;
        segments: string[];
        why?: string;
        reason?: string;
    }>;
    supportsVision: () => Promise<boolean | undefined>;
    capabilities?: (provider?: string, model?: string) => Promise<ModelCapabilitySnapshot | undefined>;
    admitImages: (images: readonly ImageAttachment[]) => Promise<{
        ok: true;
        value: AdmittedImageRef[];
    } | {
        ok: false;
        code: string;
        message: string;
    }>;
    feed: (input: {
        text: string;
        mentions: boolean;
        attachments?: PromptAttachment[];
        files?: StoredFile[];
        record?: () => void;
        deferCommit?: boolean;
    }, hooks?: {
        onMessage?: (text: string, index: number) => void;
    }) => Promise<FeedSummary>;
    setTyping: (typing: boolean) => void;
    memory: (chatPage?: number, diaryPage?: number, sessionPage?: number, dayPage?: number) => MemoryView;
    settleMind: (texts: string[]) => number;
    promoteMind: (text: string) => {
        id: string;
        kind: string;
    } | undefined;
    keepMind: (text: string) => {
        ok: true;
        truncated: boolean;
    } | {
        ok: false;
        code: string;
    };
    reasoner: string;
    buildStale: string | undefined;
    tools: string[];
    commands: () => {
        registered: boolean;
        name: string;
        detail?: string;
    };
    api: () => {
        registered: boolean;
        reason?: string;
    };
    dbCold?: () => ColdSnapshot | undefined;
    dbBrowse?: DbBrowseApi;
    notes?: string[];
    dbMaintenance?: () => {
        due: boolean;
        last?: MaintenanceReport;
        refresh?: () => MaintenanceReport | undefined;
    };
    ingress?: () => {
        provided: boolean;
        reason?: string;
        lanes: Array<{
            scope: string;
            pending: number;
        }>;
    };
    subplugins?: SubpluginsApi;
};
