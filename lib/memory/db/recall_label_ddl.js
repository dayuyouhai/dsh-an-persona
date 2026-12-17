export const RECALL_LABEL_DDL = `
CREATE TABLE IF NOT EXISTS recall_labels (
  id TEXT PRIMARY KEY,
  query_hash TEXT NOT NULL,
  query_at TEXT NOT NULL,
  scope TEXT NOT NULL,
  picked_key TEXT NOT NULL,
  verdict TEXT NOT NULL CHECK (verdict IN ('hit', 'none', 'same', 'diff', 'skip')),
  asked_at TEXT NOT NULL,
  answered_at TEXT NOT NULL,
  config_version TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS recall_labels_query ON recall_labels (query_hash, query_at);
CREATE INDEX IF NOT EXISTS recall_labels_answered ON recall_labels (answered_at);
`;
export function ensureRecallLabelTable(db) {
    db.exec(RECALL_LABEL_DDL);
}
export const RECALL_SAMPLE_DDL = `
CREATE TABLE IF NOT EXISTS recall_samples (
  id TEXT PRIMARY KEY,
  at TEXT NOT NULL,
  query TEXT NOT NULL,
  query_hash TEXT NOT NULL,
  scope TEXT NOT NULL,
  recalled INTEGER NOT NULL,
  options_json TEXT NOT NULL,
  origin TEXT NOT NULL DEFAULT 'live',
  created_at TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS recall_samples_at ON recall_samples(at);
`;
export function ensureRecallSampleTable(db) {
    db.exec(RECALL_SAMPLE_DDL);
    const columns = new Set(db.prepare('PRAGMA table_info(recall_samples)').all()
        .map((row) => String(row['name'] ?? '')));
    if (!columns.has('origin'))
        db.exec("ALTER TABLE recall_samples ADD COLUMN origin TEXT NOT NULL DEFAULT 'live'");
    if (!columns.has('created_at'))
        db.exec("ALTER TABLE recall_samples ADD COLUMN created_at TEXT NOT NULL DEFAULT ''");
    db.exec("UPDATE recall_samples SET created_at = at WHERE created_at = ''");
    db.exec("UPDATE recall_samples SET origin = 'live' WHERE origin = ''");
}
