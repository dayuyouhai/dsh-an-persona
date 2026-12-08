import type { SubpluginManifest } from './core/subplugin.js';
export type PackRead = {
    ok: true;
    manifest: SubpluginManifest;
    files: Map<string, Uint8Array>;
} | {
    ok: false;
    code: string;
};
export declare function readSubpluginPack(filename: string, bytes: Uint8Array): PackRead;
