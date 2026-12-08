import { type WakeSettings } from '../../config/schema.js';
import type { SettingsStore } from '../../core/settings.js';
import { type Ledger } from '../../memory/db/ledger.js';
export interface WakeSettingsStore {
    current(): WakeSettings;
    save(patch: unknown): {
        ok: boolean;
        error?: string;
        settings?: WakeSettings;
    };
    lastWakeAt(): string | undefined;
    markWake(at: string): void;
}
export declare function createWakeSettingsStore(options: {
    settings: SettingsStore;
    ledger: Ledger;
    fallback: WakeSettings;
}): WakeSettingsStore;
