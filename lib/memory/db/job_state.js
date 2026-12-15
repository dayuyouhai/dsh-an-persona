import { createMemoryJobStateStore } from '../../kernel/jobs/state.js';
const TABLE = `
CREATE TABLE IF NOT EXISTS job_state (
  job_id TEXT PRIMARY KEY,
  status TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_started_at TEXT,
  last_finished_at TEXT,
  last_error TEXT,
  next_retry_at TEXT,
  running_since TEXT
) WITHOUT ROWID
`;
const iso = (at) => new Date(at).toISOString();
const ms = (value) => {
    if (typeof value !== 'string')
        return undefined;
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : undefined;
};
const statusOf = (value) => {
    if (value === 'running' || value === 'retry' || value === 'dead')
        return value;
    return 'idle';
};
export function ensureJobStateTable(db) {
    db.exec(TABLE);
}
export function createJobStateStore(handle) {
    if (handle === undefined)
        return createMemoryJobStateStore();
    try {
        ensureJobStateTable(handle.db);
    }
    catch (error) {
        console.warn('[dsh-an-persona] job_state 建表失败，调度运行态退回内存：', error);
        return createMemoryJobStateStore();
    }
    return {
        all: () => {
            const rows = handle.db.prepare('SELECT * FROM job_state').all();
            const out = new Map();
            for (const row of rows) {
                const id = String(row.job_id);
                out.set(id, {
                    id,
                    status: statusOf(row.status),
                    attempts: Number(row.attempts ?? 0),
                    ...(ms(row.last_started_at) === undefined ? {} : { lastStartedAt: ms(row.last_started_at) }),
                    ...(ms(row.last_finished_at) === undefined ? {} : { lastFinishedAt: ms(row.last_finished_at) }),
                    ...(typeof row.last_error === 'string' ? { lastError: row.last_error } : {}),
                    ...(ms(row.next_retry_at) === undefined ? {} : { nextRetryAt: ms(row.next_retry_at) }),
                    ...(ms(row.running_since) === undefined ? {} : { runningSince: ms(row.running_since) }),
                });
            }
            return out;
        },
        begin: (id, at) => {
            handle.db.prepare(`
        INSERT INTO job_state (job_id, status, attempts, last_started_at, running_since, next_retry_at, last_error)
        VALUES (?, 'running', 0, ?, ?, NULL, NULL)
        ON CONFLICT(job_id) DO UPDATE SET
          status = 'running',
          last_started_at = excluded.last_started_at,
          running_since = excluded.running_since,
          next_retry_at = NULL,
          last_error = NULL
      `).run(id, iso(at), iso(at));
        },
        complete: (id, at) => {
            handle.db.prepare(`
        INSERT INTO job_state (job_id, status, attempts, last_finished_at)
        VALUES (?, 'idle', 0, ?)
        ON CONFLICT(job_id) DO UPDATE SET
          status = 'idle',
          attempts = 0,
          last_finished_at = excluded.last_finished_at,
          last_error = NULL,
          next_retry_at = NULL,
          running_since = NULL
      `).run(id, iso(at));
        },
        fail: (id, at, error, nextRetryAt, dead) => {
            handle.db.prepare(`
        INSERT INTO job_state (job_id, status, attempts, last_finished_at, last_error, next_retry_at)
        VALUES (?, ?, 1, ?, ?, ?)
        ON CONFLICT(job_id) DO UPDATE SET
          status = excluded.status,
          attempts = job_state.attempts + 1,
          last_finished_at = excluded.last_finished_at,
          last_error = excluded.last_error,
          next_retry_at = excluded.next_retry_at,
          running_since = NULL
      `).run(id, dead ? 'dead' : 'retry', iso(at), error, nextRetryAt === undefined ? null : iso(nextRetryAt));
        },
        skip: (id, at, nextRetryAt) => {
            handle.db.prepare(`
        INSERT INTO job_state (job_id, status, attempts, last_finished_at, next_retry_at)
        VALUES (?, 'retry', 0, ?, ?)
        ON CONFLICT(job_id) DO UPDATE SET
          status = 'retry',
          last_finished_at = excluded.last_finished_at,
          next_retry_at = excluded.next_retry_at,
          last_error = NULL,
          running_since = NULL
      `).run(id, iso(at), iso(nextRetryAt));
        },
        release: (id, at, error) => {
            handle.db.prepare(`
        INSERT INTO job_state (job_id, status, attempts, last_finished_at, last_error, next_retry_at)
        VALUES (?, 'retry', 0, ?, ?, ?)
        ON CONFLICT(job_id) DO UPDATE SET
          status = 'retry',
          last_finished_at = excluded.last_finished_at,
          last_error = excluded.last_error,
          next_retry_at = excluded.next_retry_at,
          running_since = NULL
      `).run(id, iso(at), error, iso(at));
        },
        reset: (id) => {
            handle.db.prepare('DELETE FROM job_state WHERE job_id = ?').run(id);
        },
        recover: (at) => {
            handle.db.prepare(`
        UPDATE job_state
        SET status = 'retry', next_retry_at = ?, last_error = 'process-restarted', running_since = NULL
        WHERE status = 'running'
      `).run(iso(at));
        },
        revive: (id, at, attempts) => {
            handle.db.prepare(`
        UPDATE job_state
        SET status = 'retry', attempts = ?, next_retry_at = ?, last_error = NULL, running_since = NULL
        WHERE job_id = ? AND status = 'dead'
      `).run(Math.max(0, Math.round(attempts)), iso(at), id);
        },
    };
}
