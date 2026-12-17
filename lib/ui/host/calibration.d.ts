import type { DbHandle } from '../../memory/db/connect.js';
import type { SettingsStore } from '../../core/settings.js';
import { type RecallLabelCounts } from '../../memory/recall_labels.js';
import { buildCalibrationQuestions, type CalibrationOption, type CalibrationQuestion } from '../../memory/calibration_questions.js';
import type { CalibrationBackfillStatus } from '../../memory/calibration_backfill.js';
export type { CalibrationOption, CalibrationQuestion };
export declare const questionsOf: typeof buildCalibrationQuestions;
export declare const CALIBRATION_THRESHOLD = 100;
export interface CalibrationStats extends RecallLabelCounts {
    answered: number;
    skipped: number;
    pending: number;
    threshold: number;
    samples: number;
}
export interface CalibrationView {
    enabled: boolean;
    questions: CalibrationQuestion[];
    stats: CalibrationStats;
    backfill: CalibrationBackfillStatus;
}
export interface CalibrationAnswer {
    id: string;
    pickedKey?: string;
    verdict?: 'same' | 'diff';
}
export interface CalibrationResult {
    ok: boolean;
    view?: CalibrationView;
    error?: 'bad-answer' | 'stale-question' | 'busy' | 'unavailable';
}
export interface CalibrationBackfillControl {
    status(): CalibrationBackfillStatus;
    pause(): void;
    reset(): void;
    run(): Promise<CalibrationBackfillStatus>;
}
export interface CalibrationApi {
    view(): CalibrationView;
    setEnabled(enabled: boolean): CalibrationView;
    answer(input: CalibrationAnswer): CalibrationResult;
    skip(id: string): CalibrationResult;
    backfillControl(action: 'start' | 'pause' | 'resume' | 'reset'): CalibrationResult;
}
export interface CalibrationOptions {
    db: DbHandle;
    settings?: SettingsStore;
    now?: () => Date;
    backfill?: CalibrationBackfillControl;
}
export declare function createCalibrationApi(options: CalibrationOptions): CalibrationApi;
