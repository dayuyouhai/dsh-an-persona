import type { HttpRequestLike, HttpResponseLike } from '../../core/types.js';
export declare const ATLAS_ASSET_PATHS: readonly ["atlas", "atlas/atlas.js", "atlas/atlas.css", "atlas/views.js", "atlas/settings.js", "atlas/db_browser.js", "atlas/tokens.css", "atlas/shell.css", "atlas/zx.png", "atlas/world.js", "atlas/world.css"];
export declare function atlasAssetCandidates(key: string): string[];
export declare function atlasAssetPath(key: string): string | undefined;
export declare function atlasHtmlCandidates(): string[];
export declare function atlasSettingsCandidates(): string[];
export declare function atlasHtmlPath(): string | undefined;
export declare function atlasSettingsPath(): string | undefined;
export type AtlasRead = (path: string) => string;
export type AtlasBinaryRead = (path: string) => Buffer;
export interface AtlasHandlerDeps {
    read?: AtlasRead;
    path?: () => string | undefined;
    settingsRead?: AtlasRead;
    settingsPath?: () => string | undefined;
    assetRead?: AtlasRead;
    assetBytes?: AtlasBinaryRead;
    assetPath?: (key: string) => string | undefined;
}
export declare function handleAtlas(req: HttpRequestLike, res: HttpResponseLike, deps?: AtlasHandlerDeps): boolean;
