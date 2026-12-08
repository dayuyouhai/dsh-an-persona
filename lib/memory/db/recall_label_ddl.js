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
