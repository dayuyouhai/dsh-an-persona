import { type ReplyDecision, type ReplySettings, type ReplyState } from '../../config/reply.js';
import type { SettingsStore } from '../../core/settings.js';
import { type Ledger } from '../../memory/db/ledger.js';
export interface ReplySettingsStore {
    current(): ReplySettings;
    save(patch: unknown): {
        ok: boolean;
        error?: string;
        settings?: ReplySettings;
    };
    state(scope: string): ReplyState;
    noteDecision(scope: string, decision: ReplyDecision): void;
}
export declare function createReplySettingsStore(options: {
    settings: SettingsStore;
    ledger: Ledger;
    fallback?: ReplySettings;
}): ReplySettingsStore;
