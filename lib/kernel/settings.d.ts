import type { SettingsStore } from '../core/settings.js';
import { type ModuleId, type ModuleSwitch, type PromptOrderSettings } from './contracts/module.js';
export interface ModulesSettings {
    disabled: ModuleId[];
    order?: ModuleId[];
    prompt?: PromptOrderSettings;
    promptDisabled?: string[];
    promptText?: Record<string, string>;
}
export declare function resolveModulesSettings(raw: unknown): ModulesSettings;
export declare function createModulesSettings(store: SettingsStore): ModuleSwitch;
