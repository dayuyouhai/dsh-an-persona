import type { KnowledgeSource } from './learn.js';
import type { SettingsStore } from './settings.js';
export interface TicEntry {
    text: string;
    when: string;
    source: KnowledgeSource;
    learnedAt: string;
    origin: 'self' | 'user';
}
export interface TicDraft {
    text: string;
    when: string;
    evidence?: string;
}
export declare const MAX_TICS = 12;
export declare const MAX_TIC_TEXT = 30;
export declare const MAX_TIC_WHEN = 40;
export declare const TIC_LINE_LIMIT = 100;
export declare const TIC_LINE_MAX = 8;
export interface TicSnapshot {
    version: number;
    at: string;
    reason: string;
    entries: TicEntry[];
}
export interface TicSnapshotView {
    version: number;
    at: string;
    reason: string;
    count: number;
    entries: Array<{
        text: string;
        when: string;
    }>;
}
export interface TicSettings {
    enabled: boolean;
}
export declare const TIC_DEFAULTS: TicSettings;
export declare function readTicSettings(settings: SettingsStore): TicSettings;
export interface TicLearnRequest {
    text?: string;
    search?: string;
    url?: string;
    voice?: string;
    sourceName?: string;
    focus?: string;
    origin?: 'self' | 'user';
}
export type TicLearnOutcome = {
    ok: true;
    entries: TicEntry[];
    skipped: Array<{
        text: string;
        reason: string;
    }>;
} | {
    ok: false;
    code: string;
    message: string;
};
export type TicFolderOutcome = {
    ok: true;
    entries: TicEntry[];
    scanned: number;
    skipped: number;
    selected: string[];
} | {
    ok: false;
    code: string;
    message: string;
};
export interface TicApi {
    read(): TicEntry[];
    line(): string;
    snapshots(): TicSnapshotView[];
    learn(input: TicLearnRequest): Promise<TicLearnOutcome>;
    learnFolder(path: string, voice?: string, origin?: 'self' | 'user'): Promise<TicFolderOutcome>;
    remove(text: string): {
        ok: true;
    } | {
        ok: false;
        error: string;
    };
    rollback(version: number): {
        ok: true;
        version: number;
        entries: TicEntry[];
    } | {
        ok: false;
        error: string;
    };
}
