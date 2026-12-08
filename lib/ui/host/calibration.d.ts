import type { DbHandle } from '../../memory/db/connect.js';
import type { DebugLog } from '../../memory/debug_log.js';
import type { SettingsStore } from '../../core/settings.js';
import { type RecallLabelCounts } from '../../memory/recall_labels.js';
import type { ChatEntry, ChatLog } from './chat_log.js';
export declare const CALIBRATION_THRESHOLD = 100;
export interface CalibrationOption {
    key: string;
    text: string;
    at: string;
    role: ChatEntry['role'];
}
export interface CalibrationQuestion {
    id: string;
    kind: 'A' | 'B';
    query: string;
    queryAt: string;
    queryHash: string;
    options: CalibrationOption[];
}
export interface CalibrationStats extends RecallLabelCounts {
    answered: number;
    skipped: number;
    pending: number;
    threshold: number;
}
export interface CalibrationView {
    enabled: boolean;
    questions: CalibrationQuestion[];
    stats: CalibrationStats;
}
export interface CalibrationAnswer {
    id: string;
    pickedKey?: string;
    verdict?: 'same' | 'diff';
}
export interface CalibrationResult {
    ok: boolean;
    view?: CalibrationView;
    error?: 'bad-answer' | 'stale-question';
}
export interface CalibrationApi {
    view(): CalibrationView;
    setEnabled(enabled: boolean): CalibrationView;
    answer(input: CalibrationAnswer): CalibrationResult;
    skip(id: string): CalibrationResult;
}
export interface CalibrationOptions {
    db: DbHandle;
    debug: Pick<DebugLog, 'recent'>;
    chat: Pick<ChatLog, 'byId'>;
    settings?: SettingsStore;
    now?: () => Date;
    turnWindow?: number;
}
export declare function createCalibrationApi(options: CalibrationOptions): CalibrationApi;
