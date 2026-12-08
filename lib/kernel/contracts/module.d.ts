import type { JobSpec } from './jobs.js';
import type { ModuleContext } from './module_context.js';
export declare const MODULE_IDS: readonly ["persona", "audit", "memory", "knowledge", "tools", "diary", "ops", "initiative"];
export type ModuleId = (typeof MODULE_IDS)[number];
export type KernelId = 'identity' | 'dialogue';
export type DependencyId = ModuleId | KernelId;
export type ModuleStatus = 'enabled' | 'disabled' | 'blocked' | 'failed';
export interface ModuleManifest {
    id: ModuleId;
    name: string;
    order: number;
    requires: readonly DependencyId[];
    setupRequires?: readonly ModuleId[];
    startRequires?: readonly DependencyId[];
    optional?: readonly ModuleId[];
    jobIds?: readonly string[];
    jobs?: (ctx: ModuleContext) => readonly JobSpec[];
    start?: (handle: unknown, ctx: ModuleContext) => void | (() => void);
    stop?: (handle: unknown) => void;
    promptIds?: readonly string[];
    panel?: {
        title: string;
        order?: number;
    };
}
export interface ModuleView extends ModuleManifest {
    status: ModuleStatus;
    reason?: string;
    missing?: readonly DependencyId[];
    dependents?: readonly ModuleId[];
    pendingRestart?: boolean;
}
export interface ModuleMutation {
    ok: boolean;
    error?: 'unknown-module' | 'dependency-disabled' | 'blocked-by-dependents' | 'save-failed';
    missing?: readonly DependencyId[];
    dependents?: readonly ModuleId[];
    restartRequired?: boolean;
}
export interface PromptOrderSettings {
    system?: Record<string, number>;
    user?: Record<string, number>;
}
export interface ModuleSwitch {
    current(): {
        disabled: readonly ModuleId[];
        order?: readonly ModuleId[];
        prompt?: PromptOrderSettings;
        promptDisabled?: readonly string[];
        promptText?: Record<string, string>;
    };
    save(next: {
        disabled: readonly ModuleId[];
        order?: readonly ModuleId[];
        prompt?: PromptOrderSettings;
        promptDisabled?: readonly string[];
        promptText?: Record<string, string>;
    }): {
        ok: boolean;
        error?: string;
    };
}
export interface ModuleRegistry {
    manifest(): ModuleView[];
    get(id: ModuleId): ModuleView | undefined;
    enabled(id: ModuleId): boolean;
    enabledForJob(jobId: string): boolean;
    enabledForPrompt(promptId: string): boolean;
    setEnabled(id: ModuleId, enabled: boolean, options?: {
        cascade?: boolean;
    }): ModuleMutation;
    setOrder(order: readonly ModuleId[]): {
        ok: boolean;
        error?: 'save-failed';
    };
    freeze(): void;
    frozen(): boolean;
}
