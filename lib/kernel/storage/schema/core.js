import { CHUNK_DDL } from './chunk.js';
import { VECTOR_DDL } from './vector.js';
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
-- records_fts.rowid 必须等于 records.rid：写入按 rowid 覆盖、删除按 rowid 点删。
-- 旧库（rowid ≠ rid，带 records_fts_ids 映射表）由 assertSchemaCurrent 拒绝，
-- 走外部 migrate-legacy-db.mjs 重建一次；运行时不做任何对齐/补齐。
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
  used_at       TEXT,
  -- 证据门与回路（v37）：复现日集合与证据键决定「成熟」是熬时间还是真复现，
  -- 反例与待验证问题决定线索能不能升立场、采集该去查什么。都是条目自身字段，
  -- 放独立表会让每条读写多一次 join。
  hit_days       TEXT,
  evidence_key   TEXT,
  counter        TEXT,
  open_questions TEXT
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
${VECTOR_DDL}
${CHUNK_DDL}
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
