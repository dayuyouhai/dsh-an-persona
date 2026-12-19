import { localDateKey } from '../core/time.js';
const STEP_COLUMNS = 'id, at, activity, place, action, kind, ref, result, case_ref, decision, from_state, to_state, note, next_review_at';
export function rowStep(row) {
    const decision = (String(row.decision ?? '') || '');
    const kind = String(row.kind ?? '');
    const text = String(row.activity ?? '');
    const note = String(row.note ?? '') || String(row.action ?? '');
    if (kind === 'world') {
        return {
            id: String(row.id ?? ''),
            at: String(row.at ?? ''),
            caseRef: '',
            source: '',
            text,
            decision: '',
            fromState: '',
            toState: '',
            note,
            nextReviewAt: '',
            kind: 'world',
            place: String(row.place ?? ''),
        };
    }
    const caseRef = String(row.case_ref ?? '') || String(row.ref ?? '');
    const legacy = String(row.decision ?? '') === '' && String(row.case_ref ?? '') === '';
    return {
        id: String(row.id ?? ''),
        at: String(row.at ?? ''),
        caseRef,
        source: legacy ? '' : String(caseRef).split(':')[0],
        text,
        decision,
        fromState: String(row.from_state ?? ''),
        toState: String(row.to_state ?? ''),
        note,
        nextReviewAt: String(row.next_review_at ?? ''),
        ...(legacy ? { legacy: true, activity: text, ref: String(row.ref ?? ''), result: String(row.result ?? '') } : {}),
    };
}
export function trailOf(db, from, to, limit = 80) {
    if (db === undefined)
        return [];
    try {
        const rows = db.prepare(`SELECT ${STEP_COLUMNS} FROM life_steps WHERE at >= ? AND at <= ? ORDER BY at ASC LIMIT ?`).all(from, to, Math.max(1, Math.min(400, limit)));
        return rows.map(rowStep);
    }
    catch {
        return [];
    }
}
export function stepsOnOf(db, date, limit = 80) {
    const start = Date.parse(`${date}T00:00:00`);
    if (!Number.isFinite(start))
        return [];
    return trailOf(db, new Date(start).toISOString(), new Date(start + 86_400_000 - 1).toISOString(), 400)
        .filter((step) => localDateKey(Date.parse(step.at)) === date)
        .slice(-limit);
}
export function recentStepsOf(db, limit = 10) {
    if (db === undefined)
        return [];
    try {
        const n = Math.max(1, Math.min(50, Math.floor(limit)));
        const rows = db.prepare(`SELECT ${STEP_COLUMNS} FROM life_steps WHERE decision <> '' AND case_ref <> '' ORDER BY at DESC LIMIT ?`).all(n);
        return rows.map(rowStep);
    }
    catch {
        return [];
    }
}
export function worldStepsOf(db, limit = 120) {
    if (db === undefined)
        return [];
    try {
        const n = Math.max(1, Math.min(400, Math.floor(limit)));
        const rows = db.prepare("SELECT at, place, activity, kind, action FROM life_steps WHERE kind = 'world' ORDER BY at DESC LIMIT ?").all(n);
        return rows.map((row) => ({
            at: String(row['at'] ?? ''),
            ...(row['place'] === undefined ? {} : { place: String(row['place'] ?? '') }),
            ...(row['activity'] === undefined ? {} : { activity: String(row['activity'] ?? '') }),
            ...(row['kind'] === undefined ? {} : { kind: String(row['kind'] ?? '') }),
            ...(row['action'] === undefined ? {} : { action: String(row['action'] ?? '') }),
        }));
    }
    catch {
        return [];
    }
}
export function lastWorldStepOf(db) {
    return worldStepsOf(db, 1)[0];
}
