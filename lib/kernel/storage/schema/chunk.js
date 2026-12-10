export const CHUNK_DDL = `
CREATE TABLE IF NOT EXISTS memory_chunks (
  chunk_id        TEXT PRIMARY KEY,
  kind            TEXT NOT NULL,
  scope           TEXT NOT NULL,
  person_id       TEXT,
  conversation_id TEXT NOT NULL DEFAULT '',
  record_id       TEXT NOT NULL DEFAULT '',
  at_start        TEXT NOT NULL,
  at_end          TEXT NOT NULL,
  text            TEXT NOT NULL,
  content_hash    TEXT NOT NULL,
  char_count      INTEGER NOT NULL DEFAULT 0,
  message_ids     TEXT NOT NULL DEFAULT '[]',
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS memory_chunks_scope_kind_at ON memory_chunks (scope, kind, at_start);
CREATE INDEX IF NOT EXISTS memory_chunks_conversation ON memory_chunks (kind, conversation_id, at_start);
CREATE INDEX IF NOT EXISTS memory_chunks_record ON memory_chunks (record_id);
CREATE VIRTUAL TABLE IF NOT EXISTS memory_chunks_fts USING fts5(
  chunk_id UNINDEXED, bg, ug, tokenize = 'unicode61', detail = none, columnsize = 0
);
CREATE TABLE IF NOT EXISTS chunk_fts_ids (
  chunk_id TEXT PRIMARY KEY,
  fts_rowid INTEGER NOT NULL
);
`;
