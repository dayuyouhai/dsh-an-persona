export const LIFE_STEPS_DDL = `
CREATE TABLE IF NOT EXISTS life_steps (
  id       TEXT PRIMARY KEY,
  at       TEXT NOT NULL,
  activity TEXT NOT NULL,
  place    TEXT NOT NULL,
  phase    INTEGER NOT NULL,
  action   TEXT NOT NULL,
  kind     TEXT NOT NULL,
  ref      TEXT NOT NULL DEFAULT '',
  result   TEXT NOT NULL DEFAULT '',
  case_ref TEXT NOT NULL DEFAULT '',
  decision TEXT NOT NULL DEFAULT '',
  from_state TEXT NOT NULL DEFAULT '',
  to_state TEXT NOT NULL DEFAULT '',
  note     TEXT NOT NULL DEFAULT '',
  next_review_at TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS life_steps_at ON life_steps (at);
`;
export const LIFE_CASES_DDL = `
CREATE TABLE IF NOT EXISTS life_cases (
  ref             TEXT PRIMARY KEY,
  source          TEXT NOT NULL,
  text            TEXT NOT NULL,
  state           TEXT NOT NULL,
  opened_at       TEXT NOT NULL,
  last_touched_at TEXT NOT NULL,
  next_review_at  TEXT,
  priority        INTEGER NOT NULL DEFAULT 3,
  review_count    INTEGER NOT NULL DEFAULT 0,
  last_decision   TEXT NOT NULL DEFAULT '',
  decision_note   TEXT NOT NULL DEFAULT '',
  evidence_ref    TEXT NOT NULL DEFAULT '',
  parent_ref      TEXT NOT NULL DEFAULT '',
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS life_cases_due ON life_cases (state, next_review_at);
CREATE INDEX IF NOT EXISTS life_cases_source ON life_cases (source);
`;
