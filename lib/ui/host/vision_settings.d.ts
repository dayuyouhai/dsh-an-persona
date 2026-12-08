import type { SettingsStore } from '../../core/settings.js';
export interface VisionModelConfig {
    mode: 'follow' | 'custom';
    enabled: boolean;
    provider: string;
    model: string;
}
export interface VisionSendConfig {
    maxMb: number;
    autoCompress: boolean;
    fetchOriginal: boolean;
}
export interface VisionSettings {
    model: VisionModelConfig;
    send: VisionSendConfig;
}
export declare const VISION_MAX_MB_MIN = 0.5;
export declare const VISION_MAX_MB_MAX = 8;
export declare const VISION_DEFAULTS: VisionSettings;
export declare function resolveVisionSettings(raw: unknown): VisionSettings;
export declare function resolveVisionModelTarget(settings: VisionSettings): {
    provider: string;
    model: string;
} | undefined;
export declare function visionMaxBytes(settings: VisionSettings): number;
export interface VisionSettingsStore {
    current(): VisionSettings;
    save(patch: unknown): {
        ok: boolean;
        error?: string;
        settings?: VisionSettings;
    };
    visionModel(): {
        provider: string;
        model: string;
    } | undefined;
}
export declare function createVisionSettingsStore(options: {
    settings: SettingsStore;
    fallback?: VisionSettings;
}): VisionSettingsStore;
