import type { SubpluginManifest } from './core/subplugin.js';
export declare function packagePluginsRoot(): string;
export declare function subpluginRoot(root: string): string;
export declare function subpluginDir(root: string, dir: string): string;
export declare function packageDir(root: string, dir: string): string;
export declare function writePackage(root: string, dir: string, files: Map<string, Uint8Array>): Promise<void>;
export declare function removePackage(root: string, dir: string): Promise<void>;
export interface DiscoveredPackage {
    dir: string;
    manifest: SubpluginManifest;
    module: string;
}
export declare function discoverPackages(root: string, note?: (message: string) => void): DiscoveredPackage[];
