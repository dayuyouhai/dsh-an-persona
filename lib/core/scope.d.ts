export declare const OWNER_SCOPE = "u-1";
export declare const OWNER_PERSON = "person:owner";
export declare const PERSON_PLATFORMS: readonly ["qq", "wx", "wecom", "tg", "dock"];
export declare const PUBLIC_PLATFORMS: readonly ["tieba", "forum", "scene"];
declare const PLATFORMS: readonly ["qq", "wx", "wecom", "tg", "dock", "tieba", "forum", "scene"];
export type Platform = (typeof PLATFORMS)[number];
export type ScopeKind = 'owner' | 'person' | 'public';
export type Audience = 'owner' | 'guest' | 'public';
export declare function audienceOf(scope: string): Audience;
export type ScopeResult = {
    ok: true;
    scope: string;
} | {
    ok: false;
    reason: string;
};
export declare function scopeKind(scope: string): ScopeKind;
export declare function normalizeScope(raw: unknown): ScopeResult;
export declare function isDirectScope(scope: string): boolean;
export declare function resolveScopeByPerson(platformWho: string, personOf: (who: string) => string): string;
export declare function platformOfScope(scope: string): string | undefined;
export declare function platformLabelOf(platform: string | undefined): string;
export declare function scopeOf(value: unknown): string;
export {};
