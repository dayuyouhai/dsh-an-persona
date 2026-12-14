import type { LifeSettings, WakeSettings } from '../config/schema.js';
export interface QuietWindow {
    enabled: boolean;
    from: string;
    to: string;
}
export interface SpeakQuiet extends QuietWindow {
    cooldownMinutes: number;
}
export declare function speakQuietOf(life: LifeSettings, wake: WakeSettings): SpeakQuiet;
export declare function inQuietWindow(at: number, window: QuietWindow): boolean;
export declare function speakCooldownUntil(input: {
    lastSpokeAt: string | undefined;
    now: number;
    replied: boolean;
    quiet: SpeakQuiet;
}): number | undefined;
