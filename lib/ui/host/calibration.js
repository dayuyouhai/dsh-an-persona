import { OWNER_SCOPE } from '../../core/scope.js';
import { queryHashOf } from '../../memory/retrieval_trace.js';
import { CALIBRATION_VERSION, createRecallLabelStore } from '../../memory/recall_labels.js';
export const CALIBRATION_THRESHOLD = 100;
function isLowConfidence(entry, trace) {
    const recalled = typeof entry.recalled === 'number' ? entry.recalled : trace.selected.length;
    if (recalled > 2)
        return false;
    const fts = trace.channels.find((channel) => channel.name === 'fts');
    const vector = trace.channels.find((channel) => channel.name === 'vector');
    const ftsThin = fts === undefined || fts.candidates < 30;
    const vectorSkipped = vector !== undefined &&
        (vector.candidates === 0 || /skip|跳过/u.test(vector.note ?? ''));
    return ftsThin || vectorSkipped;
}
function chatOptions(trace, chat) {
    const seen = new Set();
    const options = [];
    for (const hit of trace.selected) {
        if (hit.kind !== 'chat' || hit.id === undefined || hit.id === '')
            continue;
        const entry = chat.byId(hit.id);
        if (entry === undefined || entry.text.trim() === '')
            continue;
        const fingerprint = hit.contentHash || entry.text;
        if (seen.has(fingerprint))
            continue;
        seen.add(fingerprint);
        options.push({ key: hit.key, text: entry.text, at: entry.at, role: entry.role });
        if (options.length >= 5)
            break;
    }
    return options;
}
function questionsOf(options, store) {
    const answered = store.ids();
    const seenTrace = new Set();
    const questions = [];
    const entries = options.debug.recent(options.turnWindow ?? 5000, 'turn').slice().reverse();
    for (const entry of entries) {
        const trace = entry.recallTrace;
        if (trace === undefined)
            continue;
        if (entry.scope !== undefined && entry.scope !== OWNER_SCOPE)
            continue;
        const query = (entry.input ?? '').trim();
        if (query === '' || queryHashOf(query) !== trace.queryHash)
            continue;
        if (!isLowConfidence(entry, trace))
            continue;
        const traceKey = `${trace.queryHash}:${trace.at}`;
        if (seenTrace.has(traceKey))
            continue;
        seenTrace.add(traceKey);
        const candidates = chatOptions(trace, options.chat);
        if (candidates.length < 2)
            continue;
        const aid = `a:${trace.queryHash}:${trace.at}`;
        if (!answered.has(aid)) {
            questions.push({
                id: aid,
                kind: 'A',
                query,
                queryAt: trace.at,
                queryHash: trace.queryHash,
                options: candidates.slice(0, 5),
            });
        }
        const first = candidates[0];
        const second = candidates[1];
        if (first === undefined || second === undefined)
            continue;
        const bhash = `${first.key}:${second.key}`;
        const bid = `b:${trace.queryHash}:${trace.at}:${bhash}`;
        if (!answered.has(bid)) {
            questions.push({
                id: bid,
                kind: 'B',
                query,
                queryAt: trace.at,
                queryHash: trace.queryHash,
                options: [first, second],
            });
        }
    }
    return questions;
}
export function createCalibrationApi(options) {
    const store = createRecallLabelStore(options.db);
    const now = options.now ?? (() => new Date());
    function enabled() {
        const raw = options.settings?.read('panel');
        const record = typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? raw : {};
        return record['calibration'] !== false;
    }
    function view() {
        const on = enabled();
        const questions = on ? questionsOf(options, store) : [];
        const counts = store.counts();
        const skipped = counts.skip;
        return {
            enabled: on,
            questions,
            stats: {
                ...counts,
                answered: counts.total - skipped,
                skipped,
                pending: questions.length,
                threshold: CALIBRATION_THRESHOLD,
            },
        };
    }
    function record(id, queryHash, pickedKey, verdict) {
        const current = view();
        const question = current.questions.find((item) => item.id === id);
        if (question === undefined)
            return { ok: false, error: 'stale-question' };
        const at = now().toISOString();
        store.add({
            id,
            queryHash,
            queryAt: question.queryAt,
            scope: OWNER_SCOPE,
            pickedKey,
            verdict,
            askedAt: at,
            answeredAt: at,
            configVersion: CALIBRATION_VERSION,
        });
        return { ok: true, view: view() };
    }
    return {
        view,
        setEnabled(value) {
            options.settings?.save('panel', { calibration: value });
            return view();
        },
        answer(input) {
            const current = view();
            const question = current.questions.find((item) => item.id === input.id);
            if (question === undefined)
                return { ok: false, error: 'stale-question' };
            if (question.kind === 'A') {
                const picked = input.pickedKey ?? '';
                const option = question.options.find((item) => item.key === picked);
                if (option === undefined) {
                    if (picked !== 'none')
                        return { ok: false, error: 'bad-answer' };
                    return record(question.id, question.queryHash, 'none', 'none');
                }
                return record(question.id, question.queryHash, option.key, 'hit');
            }
            const verdict = input.verdict;
            if (verdict !== 'same' && verdict !== 'diff')
                return { ok: false, error: 'bad-answer' };
            return record(question.id, question.queryHash, question.options.map((item) => item.key).join('|'), verdict);
        },
        skip(id) {
            const current = view();
            const question = current.questions.find((item) => item.id === id);
            if (question === undefined)
                return { ok: false, error: 'stale-question' };
            return record(question.id, question.queryHash, '', 'skip');
        },
    };
}
