import { SETTINGS_SECTIONS } from '../core/settings.js';
import type { SettingsStore } from '../core/settings.js';
import type { SubpluginEntry } from '../core/subplugin.js';
export declare const SUBPLUGIN_LIMIT = 16;
export declare const SUBPLUGIN_SECTION: (typeof SETTINGS_SECTIONS)[number];
export declare const SUBPLUGIN_MERGE_DEFAULT_SECONDS = 3;
export declare const SUBPLUGIN_MERGE_MAX_SECONDS = 10;
export type SubpluginMutation = {
    ok: true;
    entry: SubpluginEntry;
} | {
    ok: false;
    code: string;
};
export type SubpluginSecondsMutation = {
    ok: true;
    seconds: number;
} | {
    ok: false;
    code: string;
};
export interface SubpluginSettings {
    entries(): SubpluginEntry[];
    mergeSeconds(): number;
    setMergeSeconds(value: unknown): SubpluginSecondsMutation;
    add(input: unknown): SubpluginMutation;
    put(entry: SubpluginEntry): SubpluginMutation;
    toggle(id: unknown, enabled: unknown): SubpluginMutation;
    remove(id: unknown): SubpluginMutation;
}
export declare function createSubpluginSettings(store: SettingsStore): SubpluginSettings;
