import type { SettingsStore } from '../core/settings.js';
export interface ContextWindow {
    historyLimit: number;
}
export declare const CONTEXT_DEFAULTS: ContextWindow;
export declare const CONTEXT_LIMITS: {
    readonly historyLimit: {
        readonly min: 0;
        readonly max: 40;
    };
};
export declare function resolveContextWindow(raw: unknown): ContextWindow;
export declare function applyContextPatch(current: ContextWindow, patch: unknown): {
    changed: boolean;
    window: ContextWindow;
};
export declare function saveContextWindow(options: {
    settings: SettingsStore;
    current: ContextWindow;
    patch: unknown;
}): {
    ok: boolean;
    error?: string;
    window?: ContextWindow;
};
