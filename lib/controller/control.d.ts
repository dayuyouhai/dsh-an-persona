import type { InferPort } from '../llm/gateway.js';
import type { InferPurpose } from '../llm/purposes.js';
import type { PromptBlockSpec, PromptPhase } from '../llm/prompt_blocks.js';
import type { JobSpec } from '../kernel/contracts/jobs.js';
import type { ModuleId, ModuleMutation, ModuleRegistry, ModuleView } from '../kernel/contracts/module.js';
import type { PanelCard, PanelRegistry } from '../kernel/contracts/panel.js';
import type { PromptAdmin, PromptMutation, PromptPhaseName } from '../kernel/contracts/prompt.js';
import type { ScheduleKernel, ScheduleStats } from '../kernel/jobs/scheduler.js';
export interface ControlModelSlots {
    chat: string;
    brain: string;
    search: string;
    vision: string;
}
export interface ControlDiaryView {
    enabled: boolean;
    backfillDays: number;
    pending: Array<{
        date: string;
        status: 'draft' | 'missing';
    }>;
    recent: Array<{
        date: string;
        status: 'draft' | 'final';
        title: string;
        at: string;
        keys: string[];
    }>;
}
export interface PromptBlockView extends PromptBlockSpec {
    module: ModuleId | 'kernel';
    phase: PromptPhase;
    effectiveOrder: number;
    locked: boolean;
    enabled: boolean;
    source: string;
    text?: string;
}
export interface ControlManifest {
    generatedAt: string;
    purposes: InferPurpose[];
    blocks: PromptBlockSpec[];
    modules: ModuleView[];
    panel: readonly PanelCard[];
    prompt: {
        system: PromptBlockView[];
        user: PromptBlockView[];
        overrides: {
            system: Record<string, number>;
            user: Record<string, number>;
        };
    };
    schedule: ReturnType<ScheduleKernel['manifest']>;
    stats: ScheduleStats;
    models: ControlModelSlots;
    infer: ReturnType<InferPort['stats']> & {
        recent: ReturnType<InferPort['recent']>;
        prompts: NonNullable<ReturnType<NonNullable<InferPort['prompts']>>>;
    };
    diary: ControlDiaryView;
}
export interface ControlApi {
    manifest(): ControlManifest;
    invoke(id: string): Promise<{
        ok: boolean;
        id: string;
        reason?: string;
    }>;
    setEnabled(id: string, enabled: boolean): {
        ok: boolean;
        error?: string;
    };
    setModuleEnabled(id: ModuleId, enabled: boolean, options?: {
        cascade?: boolean;
    }): ModuleMutation;
    setModuleOrder(order: readonly ModuleId[]): {
        ok: boolean;
        error?: string;
        restartRequired?: boolean;
    };
    setPromptOrder(phase: PromptPhaseName, id: string, order: number): PromptMutation;
    setPromptOrders(phase: PromptPhaseName, rows: readonly {
        id: string;
        order: number;
    }[]): PromptMutation;
    setPromptEnabled(id: string, enabled: boolean): PromptMutation;
    setPromptText(id: string, text: string): PromptMutation;
    resetPromptText(id: string): PromptMutation;
    resetPrompt(phase: PromptPhaseName): PromptMutation;
    repairDiary(date: string): Promise<{
        ok: boolean;
        date: string;
        reason?: string;
    }>;
}
export interface ControlApiDeps {
    functions: readonly JobSpec[];
    purposes: readonly InferPurpose[];
    blocks: readonly PromptBlockSpec[];
    models: () => ControlModelSlots;
    schedule: ScheduleKernel;
    modules?: ModuleRegistry;
    panel?: PanelRegistry;
    prompt?: PromptAdmin;
    promptEnabled?: (id: string) => boolean;
    promptOverrides?: () => {
        system: Record<string, number>;
        user: Record<string, number>;
    };
    promptText?: (id: string) => string | undefined;
    enabled: (id: string) => boolean;
    setEnabled: (id: string, enabled: boolean) => {
        ok: boolean;
        error?: string;
    };
    infer: InferPort;
    diary: {
        view: () => ControlDiaryView;
        repair: (date: string) => Promise<void>;
    };
    now?: () => number;
}
export declare function createControlApi(deps: ControlApiDeps): ControlApi;
