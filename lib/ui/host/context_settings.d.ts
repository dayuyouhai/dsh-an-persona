import type { ContextWindow } from '../../memory/context_window.js';
import type { SettingsStore } from '../../core/settings.js';
export interface ContextWindowStore {
    current(): ContextWindow;
    save(patch: unknown): {
        ok: boolean;
        error?: string;
        window?: ContextWindow;
    };
}
export declare function createContextWindowStore(options: {
    settings: SettingsStore;
    fallback?: ContextWindow;
}): ContextWindowStore;
