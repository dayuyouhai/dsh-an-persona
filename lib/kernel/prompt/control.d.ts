import type { SettingsStore } from '../../core/settings.js';
import type { ModuleRegistry } from '../contracts/module.js';
export interface PromptControlView {
    enabled(id: string): boolean;
    order(id: string, phase: 'system' | 'user'): number | undefined;
    text(id: string): string | undefined;
    overrides(): {
        system: Record<string, number>;
        user: Record<string, number>;
    };
}
export declare function createPromptControl(store: SettingsStore, modules: ModuleRegistry): PromptControlView;
