import { ensureRecallLabelTable } from './db/recall_label_ddl.js';
export const CALIBRATION_VERSION = 'cal-v1';
function rowOf(raw) {
    return {
        id: String(raw['id'] ?? ''),
        queryHash: String(raw['query_hash'] ?? ''),
        queryAt: String(raw['query_at'] ?? ''),
        scope: String(raw['scope'] ?? ''),
        pickedKey: String(raw['picked_key'] ?? ''),
        verdict: String(raw['verdict'] ?? 'skip'),
        askedAt: String(raw['asked_at'] ?? ''),
        answeredAt: String(raw['answered_at'] ?? ''),
        configVersion: String(raw['config_version'] ?? ''),
    };
}
export function createRecallLabelStore(handle) {
    ensureRecallLabelTable(handle.db);
    return {
        ids() {
            const rows = handle.db.prepare('SELECT id FROM recall_labels').all();
            return new Set(rows.map((row) => String(row['id'] ?? '')));
        },
        list() {
            const rows = handle.db
                .prepare('SELECT * FROM recall_labels ORDER BY answered_at DESC, id DESC')
                .all();
            return rows.map(rowOf);
        },
        counts() {
            const rows = handle.db
                .prepare('SELECT verdict, COUNT(*) AS c FROM recall_labels GROUP BY verdict')
                .all();
            const counts = { hit: 0, none: 0, same: 0, diff: 0, skip: 0, total: 0 };
            for (const row of rows) {
                const verdict = String(row['verdict'] ?? '');
                const value = Number(row['c'] ?? 0);
                if (verdict === 'hit' || verdict === 'none' || verdict === 'same' || verdict === 'diff' || verdict === 'skip') {
                    counts[verdict] = Number.isFinite(value) ? value : 0;
                    counts.total += counts[verdict];
                }
            }
            return counts;
        },
        add(label) {
            const result = handle.db
                .prepare(`INSERT INTO recall_labels
          (id, query_hash, query_at, scope, picked_key, verdict, asked_at, answered_at, config_version)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO NOTHING`)
                .run(label.id, label.queryHash, label.queryAt, label.scope, label.pickedKey, label.verdict, label.askedAt, label.answeredAt, label.configVersion);
            return Number(result.changes) > 0;
        },
    };
}
