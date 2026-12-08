import type { SubpluginEntry, SubpluginStatus } from '../core/subplugin.js';
export interface SubpluginMountDeps {
    mount(plugin: unknown, config: unknown, entry: SubpluginEntry): unknown;
    load(module: string): Promise<unknown>;
    onUnmount?: (id: string) => void;
    note?: (message: string) => void;
}
export interface SubpluginHost {
    sync(entries: SubpluginEntry[]): Promise<SubpluginStatus[]>;
    status(): SubpluginStatus[];
    unmount(id: string): void;
    dispose(): void;
}
export declare function createSubpluginHost(deps: SubpluginMountDeps): SubpluginHost;
