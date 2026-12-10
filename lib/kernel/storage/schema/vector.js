export const VECTOR_DDL = `
CREATE TABLE IF NOT EXISTS vector_meta (
  scope       TEXT PRIMARY KEY,
  version     INTEGER NOT NULL,
  dim         INTEGER NOT NULL,
  model       TEXT NOT NULL,
  built_at    TEXT NOT NULL,
  generation  INTEGER NOT NULL DEFAULT 0,
  source_hash TEXT NOT NULL DEFAULT '',
  points      INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS vectors (
  scope      TEXT NOT NULL,
  generation INTEGER NOT NULL DEFAULT 0,
  idx        INTEGER NOT NULL,
  vkey       TEXT NOT NULL,
  hash       TEXT NOT NULL,
  vec        BLOB NOT NULL DEFAULT x'',
  label      INTEGER NOT NULL DEFAULT 255,
  codes      BLOB,
  scale      REAL NOT NULL DEFAULT 1,
  PRIMARY KEY (scope, generation, idx)
);
CREATE INDEX IF NOT EXISTS vectors_label ON vectors (scope, generation, label);
CREATE TABLE IF NOT EXISTS vector_segments (
  scope      TEXT NOT NULL,
  generation INTEGER NOT NULL,
  label      INTEGER NOT NULL,
  count      INTEGER NOT NULL,
  idxs       BLOB NOT NULL,
  keys       TEXT NOT NULL,
  codes      BLOB NOT NULL,
  scales     BLOB NOT NULL,
  hashes     TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (scope, generation, label)
);
CREATE TABLE IF NOT EXISTS vector_chunk_rows (
  scope       TEXT NOT NULL,
  generation  INTEGER NOT NULL,
  vkey        TEXT NOT NULL,
  hash        TEXT NOT NULL,
  label       INTEGER NOT NULL,
  codes       BLOB NOT NULL,
  scale       REAL NOT NULL,
  PRIMARY KEY (scope, generation, vkey)
);
CREATE INDEX IF NOT EXISTS vector_chunk_rows_label ON vector_chunk_rows (scope, generation, label);
`;
