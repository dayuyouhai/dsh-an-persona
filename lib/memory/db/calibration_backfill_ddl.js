export const CALIBRATION_BACKFILL_DDL = `
CREATE TABLE IF NOT EXISTS calibration_backfill (
  scope TEXT PRIMARY KEY,
  cursor_at TEXT NOT NULL DEFAULT '',
  cursor_id TEXT NOT NULL DEFAULT '',
  until_at TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'idle',
  processed_queries INTEGER NOT NULL DEFAULT 0,
  questions INTEGER NOT NULL DEFAULT 0,
  skipped_insufficient INTEGER NOT NULL DEFAULT 0,
  skipped_covered INTEGER NOT NULL DEFAULT 0,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_batch_at TEXT NOT NULL DEFAULT '',
  last_error TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT ''
)`;
export function ensureCalibrationBackfillTable(db) {
    db.exec(CALIBRATION_BACKFILL_DDL);
}
