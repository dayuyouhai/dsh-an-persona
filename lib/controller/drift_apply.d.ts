import type { SettingsStore } from '../core/settings.js';
import type { GrowthRuntime } from '../memory/growth.js';
import type { ObservationView } from '../memory/drift.js';
import { type ObservationStore } from '../memory/drift_store.js';
import type { RecordsDb } from '../memory/db/store.js';
export declare function createDriftRuntime(deps: {
    settings: SettingsStore;
    db?: RecordsDb;
}): {
    drift: ObservationRuntime;
    growth: GrowthRuntime;
};
export declare function observationPanel(drift: ObservationRuntime): {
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
export interface ObservationRuntimeDeps {
    store: ObservationStore;
    settings: SettingsStore;
    growth: GrowthRuntime;
    persistent: boolean;
    transact?: (work: () => void) => void;
    now?: () => Date;
}
export interface ObservationCheckDeps {
    lastAt: () => string;
    maybeRun: (options: {
        force: boolean;
    }) => Promise<void>;
}
export interface ObservationRuntime {
    observe(input: {
        text: string;
        why: string;
    }, basedOn?: string[]): string | undefined;
    observing(): ObservationView[];
    keep(text: string, by?: 'owner' | 'self'): {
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
    check(deps: ObservationCheckDeps): Promise<string>;
}
