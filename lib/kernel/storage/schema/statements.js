export const STATEMENTS_DDL = `
CREATE TABLE IF NOT EXISTS statements (
  id         TEXT PRIMARY KEY,
  at         TEXT NOT NULL,
  scope      TEXT NOT NULL DEFAULT 'u-1',
  quote      TEXT NOT NULL,
  chat_id    TEXT NOT NULL,
  kind       TEXT NOT NULL,
  who        TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS statements_at ON statements (at);
CREATE INDEX IF NOT EXISTS statements_scope_at ON statements (scope, at);
`;
