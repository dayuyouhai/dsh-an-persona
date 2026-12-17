export const CARD_BACKFILL_DDL = `
CREATE TABLE IF NOT EXISTS card_backfill (
  scope TEXT PRIMARY KEY,
  cursor_at TEXT NOT NULL DEFAULT '',
  cursor_id TEXT NOT NULL DEFAULT '',
  until_at TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'idle',
  processed INTEGER NOT NULL DEFAULT 0,
  candidates INTEGER NOT NULL DEFAULT 0,
  cards INTEGER NOT NULL DEFAULT 0,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_batch_at TEXT NOT NULL DEFAULT '',
  last_error TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT ''
)`;
export function ensureCardBackfillTable(db) {
    db.exec(CARD_BACKFILL_DDL);
}
