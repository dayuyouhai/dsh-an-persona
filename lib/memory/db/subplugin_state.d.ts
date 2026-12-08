import type { SubpluginDataApi } from '../../core/subplugin.js';
import type { DbHandle } from './connect.js';
export interface SubpluginStateStore {
    read(pluginId: string, key: string): unknown;
    write(pluginId: string, key: string, value: unknown): void;
    remove(pluginId: string, key: string): void;
    keys(pluginId: string): string[];
    clear(pluginId: string): void;
}
export declare function createSubpluginStateStore(handle?: DbHandle): SubpluginStateStore;
export declare function createSubpluginData(state: SubpluginStateStore, pluginId: string): SubpluginDataApi;
export declare function importLegacySubpluginStores(state: SubpluginStateStore, handle: DbHandle | undefined, dataDir: string, note?: (message: string) => void): void;
