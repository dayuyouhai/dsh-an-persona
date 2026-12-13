import { randomUUID } from 'node:crypto';
import { LEDGER_KEYS } from './db/ledger.js';
import { localDateKey } from '../core/time.js';
import { buildLifeBoard } from './life_board.js';
import { LIFE_QUEUE_LIMIT, cleanActivityText, emptyLifeState, } from '../core/life.js';
import { DECISION_LABEL, SOURCE_LABEL, isOpenState, } from '../core/life_triage.js';
import { appendInterrupt, removeQueueItem } from './life_queue.js';
function clock(now) {
    return new Date(now).toISOString();
}
function id(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${randomUUID().slice(0, 8)}`;
}
function rowCase(row) {
    const state = String(row['state'] ?? 'inbox');
    return {
        ref: String(row['ref'] ?? ''),
        source: String(row['source'] ?? 'mind'),
        text: String(row['text'] ?? ''),
        state,
        openedAt: String(row['opened_at'] ?? ''),
        lastTouchedAt: String(row['last_touched_at'] ?? ''),
        ...(row['next_review_at'] === null || row['next_review_at'] === undefined ? {} : { nextReviewAt: String(row['next_review_at']) }),
        priority: Number(row['priority'] ?? 3),
        reviewCount: Number(row['review_count'] ?? 0),
        ...(String(row['last_decision'] ?? '') === '' ? {} : { lastDecision: String(row['last_decision']) }),
        ...(String(row['decision_note'] ?? '') === '' ? {} : { decisionNote: String(row['decision_note']) }),
        ...(String(row['evidence_ref'] ?? '') === '' ? {} : { evidenceRef: String(row['evidence_ref']) }),
        ...(String(row['parent_ref'] ?? '') === '' ? {} : { parentRef: String(row['parent_ref']) }),
    };
}
function rowStep(row) {
    const decision = (String(row.decision ?? '') || '');
    const caseRef = String(row.case_ref ?? '') || String(row.ref ?? '');
    const legacy = String(row.decision ?? '') === '' && String(row.case_ref ?? '') === '';
    const text = String(row.activity ?? '');
    return {
        id: String(row.id ?? ''),
        at: String(row.at ?? ''),
        caseRef,
        source: legacy ? '' : String(caseRef).split(':')[0],
        text,
        decision,
        fromState: String(row.from_state ?? ''),
        toState: String(row.to_state ?? ''),
        note: String(row.note ?? '') || String(row.action ?? ''),
        nextReviewAt: String(row.next_review_at ?? ''),
        ...(legacy ? { legacy: true, activity: text, ref: String(row.ref ?? ''), result: String(row.result ?? '') } : {}),
    };
}
function normalizeState(raw, now) {
    const day = localDateKey(now);
    const base = raw === undefined ? emptyLifeState(day) : raw;
    return {
        ...base,
        day,
        queue: Array.isArray(base.queue) ? base.queue.slice(0, LIFE_QUEUE_LIMIT) : [],
        circuit: {
            failures: Number.isFinite(base.circuit?.failures) ? (base.circuit?.failures ?? 0) : 0,
            ...(base.circuit?.until === undefined ? {} : { until: base.circuit.until }),
        },
    };
}
function prioritize(source) {
    return source === 'queue' ? 1 : source === 'chat' ? 2 : source === 'mind' ? 3 : 4;
}
export function createLifeCaseStore(handle, ledger) {
    const conn = () => handle?.db;
    const read = () => ledger.read(LEDGER_KEYS.life);
    const updateState = (now, work) => {
        ledger.update(LEDGER_KEYS.life, (current) => {
            const state = normalizeState(current, now);
            work(state);
            return state;
        });
    };
    const cases = () => {
        const db = conn();
        if (db === undefined)
            return [];
        try {
            const rows = db.prepare('SELECT * FROM life_cases ORDER BY CASE state WHEN \'inbox\' THEN 0 WHEN \'active\' THEN 1 WHEN \'waiting\' THEN 2 ELSE 3 END, priority ASC, opened_at ASC').all();
            return rows.map(rowCase);
        }
        catch {
            return [];
        }
    };
    const due = (now) => {
        const db = conn();
        if (db === undefined)
            return undefined;
        try {
            const row = db.prepare("SELECT * FROM life_cases WHERE state IN ('inbox','active','waiting') AND (next_review_at IS NULL OR next_review_at <= ?) ORDER BY priority ASC, COALESCE(next_review_at, '') ASC, opened_at ASC LIMIT 1").get(clock(now));
            return row === undefined ? undefined : rowCase(row);
        }
        catch {
            return undefined;
        }
    };
    const ensure = (candidates, now) => {
        const db = conn();
        if (db === undefined || candidates.length === 0)
            return;
        const stamp = clock(now);
        const find = db.prepare('SELECT ref, text FROM life_cases WHERE ref = ?');
        const insert = db.prepare('INSERT INTO life_cases (ref, source, text, state, opened_at, last_touched_at, next_review_at, priority, review_count, last_decision, decision_note, evidence_ref, parent_ref, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, \'\', \'\', ?, ?)');
        const touch = db.prepare('UPDATE life_cases SET text = ?, priority = ?, updated_at = ? WHERE ref = ?');
        handle?.transact(() => {
            for (const candidate of candidates) {
                const text = candidate.text.replace(/\s+/gu, ' ').trim();
                if (text === '' || candidate.ref === '')
                    continue;
                const existing = find.get(candidate.ref);
                if (existing !== undefined) {
                    if (String(existing['text'] ?? '') !== text)
                        touch.run(text, prioritize(candidate.source), stamp, candidate.ref);
                    continue;
                }
                insert.run(candidate.ref, candidate.source, text, 'inbox', candidate.at, stamp, stamp, candidate.priority || prioritize(candidate.source), '', '', stamp, stamp);
            }
        });
    };
    const retire = (refs, reason, now) => {
        const db = conn();
        if (db === undefined)
            return 0;
        const stamp = clock(now);
        const unique = [...new Set(refs.filter((ref) => ref.trim() !== ''))];
        const orphans = db.prepare("SELECT ref FROM life_cases lc WHERE lc.source = 'mind' AND lc.state IN ('inbox','waiting') AND NOT EXISTS (SELECT 1 FROM mind m WHERE m.id = substr(lc.ref, 6))").all();
        for (const row of orphans) {
            const ref = String(row['ref'] ?? '');
            if (ref !== '' && !unique.includes(ref))
                unique.push(ref);
        }
        if (unique.length === 0)
            return 0;
        let retired = 0;
        const find = db.prepare("SELECT * FROM life_cases WHERE ref = ? AND state IN ('inbox','waiting') AND source IN ('chat','learn','mind')");
        const update = db.prepare("UPDATE life_cases SET state = 'settled', last_decision = 'settle', decision_note = ?, next_review_at = NULL, updated_at = ? WHERE ref = ? AND state IN ('inbox','waiting')");
        const step = db.prepare('INSERT INTO life_steps (id, at, activity, place, phase, action, kind, ref, result, case_ref, decision, from_state, to_state, note, next_review_at, created_at) VALUES (?, ?, ?, \'\', 0, \'\', \'step\', ?, \'\', ?, ?, ?, ?, ?, \'\', ?)');
        handle?.transact(() => {
            for (const ref of unique) {
                const row = find.get(ref);
                if (row === undefined)
                    continue;
                const current = rowCase(row);
                update.run(reason, stamp, ref);
                step.run(id('step'), stamp, current.text.slice(0, 80), ref, ref, '', current.state, 'settled', reason, stamp);
                retired += 1;
            }
        });
        return retired;
    };
    const claim = (ref, now) => {
        const db = conn();
        if (db === undefined)
            return undefined;
        let claimed;
        handle?.transact(() => {
            const row = db.prepare('SELECT * FROM life_cases WHERE ref = ? AND state IN (\'inbox\',\'active\',\'waiting\')').get(ref);
            if (row === undefined)
                return;
            const stamp = clock(now);
            db.prepare("UPDATE life_cases SET state = 'active', last_touched_at = ?, next_review_at = ?, review_count = review_count + 1, updated_at = ? WHERE ref = ?").run(stamp, clock(now + 15 * 60_000), stamp, ref);
            const next = db.prepare('SELECT * FROM life_cases WHERE ref = ?').get(ref);
            if (next !== undefined)
                claimed = rowCase(next);
        });
        return claimed;
    };
    const decide = (input) => {
        const db = conn();
        if (db === undefined)
            return undefined;
        let step;
        handle?.transact(() => {
            const row = db.prepare('SELECT * FROM life_cases WHERE ref = ?').get(input.ref);
            if (row === undefined)
                return;
            const current = rowCase(row);
            const toState = input.decision === 'settle' ? 'settled'
                : input.decision === 'connect' ? 'superseded'
                    : input.decision === 'complete' ? 'done'
                        : input.decision === 'advance' ? 'active'
                            : 'waiting';
            const stamp = clock(input.now);
            const next = input.nextReviewAt ?? null;
            db.prepare('UPDATE life_cases SET state = ?, last_touched_at = ?, next_review_at = ?, last_decision = ?, decision_note = ?, evidence_ref = ?, parent_ref = ?, updated_at = ? WHERE ref = ?').run(toState, stamp, next, input.decision, input.note, input.evidenceRef ?? '', input.parentRef ?? '', stamp, input.ref);
            if (input.decision === 'connect' && input.parentRef !== undefined) {
                db.prepare("UPDATE life_cases SET state = 'active', last_touched_at = ?, next_review_at = ?, priority = MIN(priority, 2), updated_at = ? WHERE ref = ? AND state IN ('inbox','active','waiting')").run(stamp, stamp, stamp, input.parentRef);
            }
            const stepId = id('step');
            db.prepare('INSERT INTO life_steps (id, at, activity, place, phase, action, kind, ref, result, case_ref, decision, from_state, to_state, note, next_review_at, created_at) VALUES (?, ?, ?, \'\', 0, \'\', \'step\', ?, \'\', ?, ?, ?, ?, ?, ?, ?)').run(stepId, stamp, current.text.slice(0, 80), input.ref, input.ref, input.decision, current.state, toState, input.note, next ?? '', stamp);
            step = {
                id: stepId,
                at: stamp,
                caseRef: input.ref,
                source: current.source,
                text: current.text,
                decision: input.decision,
                fromState: current.state,
                toState,
                note: input.note,
                nextReviewAt: next ?? '',
            };
            db.prepare('UPDATE life_cases SET updated_at = ? WHERE ref = ?').run(stamp, input.ref);
        });
        return step;
    };
    const noteEvidence = (ref, titles, now) => {
        const db = conn();
        if (db === undefined)
            return;
        const evidence = titles.filter((title) => title.trim() !== '').slice(0, 3).join('、');
        if (evidence === '')
            return;
        try {
            db.prepare("UPDATE life_cases SET evidence_ref = ?, updated_at = ? WHERE ref = ? AND state = 'waiting'").run(`search:${evidence}`, clock(now), ref);
        }
        catch {
        }
    };
    const noteInterrupt = (text, now) => {
        const cleaned = cleanActivityText(text, 40);
        if (cleaned === undefined || cleaned.length < 4)
            return;
        if (/^(?:嗯|哦|好|行|可以|哈哈|收到|谢谢|在吗|早|晚安)[。！？!?]*$/u.test(cleaned))
            return;
        updateState(now, (state) => appendInterrupt(state, cleaned, id('q'), clock(now)));
    };
    const shift = (text, now) => {
        const cleaned = cleanActivityText(text, 40);
        if (cleaned === undefined)
            return false;
        updateState(now, (state) => appendInterrupt(state, cleaned, id('q'), clock(now)));
        return true;
    };
    const dropQueue = (itemId, now) => {
        if (itemId.trim() === '')
            return false;
        let ok = false;
        updateState(now, (state) => {
            ok = removeQueueItem(state, itemId);
        });
        if (ok) {
            const db = conn();
            try {
                db?.prepare("UPDATE life_cases SET state = 'settled', last_decision = 'settle', decision_note = '手边事已删除', next_review_at = NULL, updated_at = ? WHERE ref = ? AND state IN ('inbox','active','waiting')")
                    .run(clock(now), `queue:${itemId}`);
            }
            catch {
            }
        }
        return ok;
    };
    const noteResult = (query, titles, now, error) => {
        const clean = titles.filter((title) => title.trim() !== '').slice(0, 3);
        updateState(now, (state) => {
            state.lastResult = { query, titles: clean, at: clock(now), ...(error === undefined ? {} : { error }) };
        });
    };
    const claimSearch = (now, maxPerDay, cooldownMinutes = 45) => {
        let ok = false;
        updateState(now, (state) => {
            if (maxPerDay >= 0 && state.counts.searches >= maxPerDay)
                return;
            const last = state.lastSearchAt === undefined ? undefined : Date.parse(state.lastSearchAt);
            if (last !== undefined && Number.isFinite(last) && now - last < cooldownMinutes * 60_000)
                return;
            state.counts.searches += 1;
            state.lastSearchAt = clock(now);
            ok = true;
        });
        return ok;
    };
    const claimKeep = (now, maxPerDay) => {
        let ok = false;
        updateState(now, (state) => {
            if (state.counts.keeps >= maxPerDay)
                return;
            state.counts.keeps += 1;
            ok = true;
        });
        return ok;
    };
    const markThink = (now) => {
        updateState(now, (state) => { state.lastThinkAt = clock(now); });
    };
    const fail = (now) => {
        updateState(now, (state) => {
            state.circuit.failures += 1;
            if (state.circuit.failures >= 3)
                state.circuit.until = clock(now + 15 * 60_000);
        });
    };
    const trail = (from, to, limit = 80) => {
        const db = conn();
        if (db === undefined)
            return [];
        try {
            const rows = db.prepare('SELECT id, at, activity, action, kind, ref, result, case_ref, decision, from_state, to_state, note, next_review_at FROM life_steps WHERE at >= ? AND at <= ? ORDER BY at ASC LIMIT ?').all(from, to, Math.max(1, Math.min(400, limit)));
            return rows.map(rowStep);
        }
        catch {
            return [];
        }
    };
    const stepsOn = (date, limit = 80) => {
        const start = Date.parse(`${date}T00:00:00`);
        if (!Number.isFinite(start))
            return [];
        return trail(new Date(start).toISOString(), new Date(start + 86_400_000 - 1).toISOString(), 400)
            .filter((step) => localDateKey(Date.parse(step.at)) === date)
            .slice(-limit);
    };
    const summary = (all, now) => {
        const start = Date.parse(`${localDateKey(now)}T00:00:00`);
        const todaySteps = stepsOn(localDateKey(now), 400).filter((step) => !step.legacy && step.decision !== '');
        const open = all.filter((item) => isOpenState(item.state));
        return {
            total: all.length,
            due: open.filter((item) => item.nextReviewAt === undefined || Date.parse(item.nextReviewAt) <= now).length,
            inbox: all.filter((item) => item.state === 'inbox').length,
            active: all.filter((item) => item.state === 'active').length,
            waiting: all.filter((item) => item.state === 'waiting').length,
            done: all.filter((item) => item.state === 'done').length,
            settled: all.filter((item) => item.state === 'settled').length,
            superseded: all.filter((item) => item.state === 'superseded').length,
            todayDecisions: todaySteps.length,
            newToday: all.filter((item) => Number.isFinite(Date.parse(item.openedAt)) && Date.parse(item.openedAt) >= start).length,
        };
    };
    const stats = (now) => {
        const state = read();
        const all = cases();
        return {
            ...(state === undefined ? {} : { state }),
            cases: all,
            summary: summary(all, now),
            problems: ledger.problems(),
        };
    };
    return {
        read,
        cases,
        board: (now) => buildLifeBoard(cases(), now),
        due,
        ensure,
        retire,
        claim,
        decide,
        noteEvidence,
        noteInterrupt,
        shift,
        dropQueue,
        noteResult,
        claimSearch,
        claimKeep,
        markThink,
        fail,
        trail,
        stepsOn,
        stats,
    };
}
export { DECISION_LABEL, SOURCE_LABEL };
