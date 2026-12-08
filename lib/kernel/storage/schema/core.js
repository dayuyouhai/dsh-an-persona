export const CORE_DDL = `
CREATE TABLE IF NOT EXISTS records (
  rid  INTEGER PRIMARY KEY,
  kind TEXT NOT NULL,
  id   TEXT NOT NULL,
  at   TEXT NOT NULL,
  body TEXT NOT NULL,
  scope TEXT NOT NULL DEFAULT 'u-1',
  person_id TEXT,
  content_hash TEXT,
  conversation_id TEXT,
  canonical_id TEXT,
  UNIQUE (kind, id)
);
CREATE INDEX IF NOT EXISTS records_kind_at ON records (kind, at);
CREATE INDEX IF NOT EXISTS records_at ON records (at);
CREATE VIRTUAL TABLE IF NOT EXISTS records_fts USING fts5(
  rid UNINDEXED,
  bg,
  ug,
  tokenize = 'unicode61',
  detail = none,
  columnsize = 0
);
CREATE TABLE IF NOT EXISTS meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS subplugin_state (
  plugin_id  TEXT NOT NULL,
  key        TEXT NOT NULL,
  value      TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  bytes      INTEGER NOT NULL,
  PRIMARY KEY (plugin_id, key)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS versions (
  version         INTEGER PRIMARY KEY,
  package_version TEXT NOT NULL,
  at              TEXT NOT NULL,
  reason          TEXT NOT NULL,
  note            TEXT,
  body            TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS mind (
  id            TEXT PRIMARY KEY,
  kind          TEXT NOT NULL,
  text          TEXT NOT NULL,
  why           TEXT NOT NULL DEFAULT '',
  weight        INTEGER NOT NULL DEFAULT 3,
  hits          INTEGER NOT NULL DEFAULT 0,
  first_at      TEXT NOT NULL,
  last_at       TEXT NOT NULL,
  spoken_at     TEXT,
  looked_at     TEXT,
  mention_count INTEGER NOT NULL DEFAULT 0,
  superseded_by TEXT,
  seed          TEXT,
  grounded      INTEGER,
  settled_at    TEXT,
  cluster_id    TEXT,
  derived_from  TEXT,
  used_at       TEXT
);
CREATE INDEX IF NOT EXISTS mind_last_at ON mind (last_at);
CREATE INDEX IF NOT EXISTS mind_kind ON mind (kind);
CREATE TABLE IF NOT EXISTS mind_sources (
  mind_id  TEXT NOT NULL,
  event_id TEXT NOT NULL,
  PRIMARY KEY (mind_id, event_id)
);
CREATE TABLE IF NOT EXISTS person_account (
  source_scope TEXT PRIMARY KEY,
  person_id    TEXT NOT NULL,
  label        TEXT NOT NULL DEFAULT '',
  first_seen   TEXT NOT NULL DEFAULT '',
  last_seen    TEXT NOT NULL DEFAULT '',
  linked_by    TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS person_account_person ON person_account (person_id);
CREATE TABLE IF NOT EXISTS persons (
  who        TEXT PRIMARY KEY,
  owner      INTEGER NOT NULL DEFAULT 0,
  name       TEXT NOT NULL DEFAULT '',
  role       TEXT NOT NULL DEFAULT '',
  gender     TEXT NOT NULL DEFAULT 'none',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS relations (
  who         TEXT PRIMARY KEY REFERENCES persons (who) ON DELETE CASCADE,
  familiarity REAL NOT NULL DEFAULT 0,
  closeness   REAL NOT NULL DEFAULT 0.3,
  trust       REAL NOT NULL DEFAULT 0.4,
  tension     REAL NOT NULL DEFAULT 0,
  stage       TEXT NOT NULL DEFAULT '陌生',
  why         TEXT NOT NULL DEFAULT '',
  at          TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS impressions (
  id            TEXT PRIMARY KEY,
  who           TEXT NOT NULL REFERENCES persons (who) ON DELETE CASCADE,
  kind          TEXT NOT NULL,
  text          TEXT NOT NULL,
  why           TEXT NOT NULL DEFAULT '',
  weight        INTEGER NOT NULL DEFAULT 3,
  hits          INTEGER NOT NULL DEFAULT 1,
  first_at      TEXT NOT NULL DEFAULT '',
  last_at       TEXT NOT NULL DEFAULT '',
  closed_at     TEXT,
  superseded_by TEXT REFERENCES impressions (id) ON DELETE SET NULL,
  forgotten_at  TEXT,
  proposed      INTEGER NOT NULL DEFAULT 0,
  asked_at      TEXT,
  due_at        TEXT,
  reminded_at   TEXT,
  remind_count  INTEGER NOT NULL DEFAULT 0,
  last_remind_at TEXT,
  quotes        TEXT,
  fact_legacy   INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS impressions_who ON impressions (who, kind);
CREATE TABLE IF NOT EXISTS terms (
  id            TEXT PRIMARY KEY,
  who           TEXT NOT NULL REFERENCES persons (who) ON DELETE CASCADE,
  text          TEXT NOT NULL,
  why           TEXT NOT NULL DEFAULT '',
  hits          INTEGER NOT NULL DEFAULT 1,
  first_at      TEXT NOT NULL DEFAULT '',
  last_at       TEXT NOT NULL DEFAULT '',
  superseded_by TEXT REFERENCES terms (id) ON DELETE SET NULL,
  superseded_at TEXT,
  side          TEXT NOT NULL DEFAULT 'owner'
);
CREATE INDEX IF NOT EXISTS terms_who ON terms (who);
CREATE TABLE IF NOT EXISTS person_sources (
  target_kind TEXT NOT NULL,
  target_id   TEXT NOT NULL,
  event_id    TEXT NOT NULL,
  PRIMARY KEY (target_kind, target_id, event_id)
);
CREATE INDEX IF NOT EXISTS person_sources_event ON person_sources (event_id);
CREATE TABLE IF NOT EXISTS vector_meta (
  scope       TEXT PRIMARY KEY,
  version     INTEGER NOT NULL,
  dim         INTEGER NOT NULL,
  model       TEXT NOT NULL,
  built_at    TEXT NOT NULL,
  source_hash TEXT NOT NULL DEFAULT '',
  points      INTEGER NOT NULL DEFAULT 0,
  generation  INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS vectors (
  scope      TEXT NOT NULL,
  generation INTEGER NOT NULL DEFAULT 0,
  idx        INTEGER NOT NULL,
  vkey       TEXT NOT NULL,
  hash       TEXT NOT NULL,
  vec        BLOB NOT NULL DEFAULT x'',
  codes      BLOB,
  scale      REAL NOT NULL DEFAULT 1,
  label      INTEGER NOT NULL DEFAULT 255,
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
  hashes     TEXT NOT NULL DEFAULT '',
  codes      BLOB NOT NULL,
  scales     BLOB NOT NULL,
  PRIMARY KEY (scope, generation, label)
);
CREATE TABLE IF NOT EXISTS vector_chunk_rows (
  scope      TEXT NOT NULL,
  generation INTEGER NOT NULL,
  vkey       TEXT NOT NULL,
  hash       TEXT NOT NULL,
  label      INTEGER NOT NULL,
  codes      BLOB NOT NULL,
  scale      REAL NOT NULL,
  PRIMARY KEY (scope, generation, vkey)
);
CREATE INDEX IF NOT EXISTS vector_chunk_rows_label ON vector_chunk_rows (scope, generation, label);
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
CREATE TABLE IF NOT EXISTS artifacts (
  artifact_id      TEXT PRIMARY KEY,
  type             TEXT NOT NULL,
  content_hash     TEXT NOT NULL,
  text             TEXT NOT NULL,
  occurrence_count INTEGER NOT NULL DEFAULT 0,
  first_at         TEXT NOT NULL,
  last_at          TEXT NOT NULL,
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL,
  UNIQUE (content_hash)
);
CREATE INDEX IF NOT EXISTS artifacts_type ON artifacts (type, last_at);
CREATE TABLE IF NOT EXISTS artifact_occurrences (
  artifact_id TEXT NOT NULL REFERENCES artifacts (artifact_id) ON DELETE CASCADE,
  record_id   TEXT NOT NULL,
  at          TEXT NOT NULL,
  PRIMARY KEY (artifact_id, record_id)
);
CREATE INDEX IF NOT EXISTS artifact_occurrences_record ON artifact_occurrences (record_id);
`;
