import { isOwnedKind, OWNED_KINDS } from '../record_kinds.js';
import { dayVectorText } from '../day_cues.js';
export function vectorRowsOf(handle, deps) {
    const excluded = [...OWNED_KINDS];
    const marks = excluded.map(() => '?').join(', ');
    const rows = handle
        .prepare(`SELECT kind, id, at, body, scope FROM records WHERE kind NOT IN (${marks}) ORDER BY at ASC, rowid ASC`)
        .all(...excluded);
    const out = [];
    for (const row of rows) {
        const kind = String(row['kind'] ?? '');
        if (isOwnedKind(kind))
            continue;
        const body = deps.parseBody(row['body']);
        if (body === undefined)
            continue;
        const text = (kind === 'day' ? dayVectorText(body) : deps.textOf(body)).trim();
        if (text === '')
            continue;
        out.push({
            kind,
            id: String(row['id'] ?? ''),
            at: String(row['at'] ?? ''),
            text,
            scope: String(row['scope'] ?? ''),
        });
    }
    return out;
}
