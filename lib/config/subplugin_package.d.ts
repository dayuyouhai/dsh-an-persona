import type { SubpluginManifest } from '../core/subplugin.js';
export declare const SUBPLUGIN_ID_PATTERN: RegExp;
export type ManifestParse = {
    ok: true;
    manifest: SubpluginManifest;
} | {
    ok: false;
    code: string;
};
export declare function relativeEntry(value: unknown): string | undefined;
export declare function parsePackageJson(raw: unknown, fallbackName: string): ManifestParse;
