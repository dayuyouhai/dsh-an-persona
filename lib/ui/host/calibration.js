import { OWNER_SCOPE } from '../../core/scope.js';
import { CALIBRATION_VERSION, createRecallLabelStore } from '../../memory/recall_labels.js';
import { createRecallSampleStore } from '../../memory/recall_samples.js';
import { createDayCueAskStore } from '../../memory/day_cue_store.js';
import { buildCalibrationQuestions } from '../../memory/calibration_questions.js';
export const questionsOf = buildCalibrationQuestions;
export const CALIBRATION_THRESHOLD = 100;
const EMPTY_BACKFILL = {
    status: 'idle',
    processedQueries: 0,
    questions: 0,
    skippedInsufficient: 0,
    skippedCovered: 0,
    cursorAt: '',
    untilAt: '',
    coverage: { months: [], emptyMonths: [], thinMonths: [], pendingA: 0, pendingB: 0 },
};
export function createCalibrationApi(options) {
    const labelStore = createRecallLabelStore(options.db);
    const sampleStore = createRecallSampleStore(options.db);
    const now = options.now ?? (() => new Date());
    function enabled() {
        const raw = options.settings?.read('panel');
        const record = typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? raw : {};
        return record['calibration'] !== false;
    }
    function view() {
        const on = enabled();
        const labels = new Map(labelStore.list().map((label) => [label.id, label.verdict]));
        const questions = on ? buildCalibrationQuestions(sampleStore.list(), labels) : [];
        const counts = labelStore.counts();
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
                samples: sampleStore.count(),
            },
            backfill: options.backfill?.status() ?? EMPTY_BACKFILL,
        };
    }
    function enqueueLearn(question, at) {
        for (const kind of ['day', 'fact']) {
            try {
                createDayCueAskStore(options.db).add({ kind, query: question.query, source: 'label-none', at });
            }
            catch {
            }
        }
    }
    function record(question, pickedKey, verdict) {
        const at = now().toISOString();
        const inserted = labelStore.add({
            id: question.id,
            queryHash: question.queryHash,
            queryAt: question.queryAt,
            scope: OWNER_SCOPE,
            pickedKey,
            verdict,
            askedAt: at,
            answeredAt: at,
            configVersion: CALIBRATION_VERSION,
        });
        if (inserted && verdict === 'none')
            enqueueLearn(question, at);
        return { ok: true, view: view() };
    }
    function find(id) {
        const current = view();
        const question = current.questions.find((item) => item.id === id);
        return question === undefined ? undefined : { question, view: current };
    }
    return {
        view,
        setEnabled(value) {
            options.settings?.save('panel', { calibration: value });
            return view();
        },
        answer(input) {
            const found = find(input.id);
            if (found === undefined)
                return { ok: false, error: 'stale-question' };
            const { question } = found;
            if (question.kind === 'A') {
                const picked = input.pickedKey ?? '';
                const option = question.options.find((item) => item.key === picked);
                if (option === undefined) {
                    if (picked !== 'none')
                        return { ok: false, error: 'bad-answer' };
                    return record(question, 'none', 'none');
                }
                return record(question, option.key, 'hit');
            }
            const verdict = input.verdict;
            if (verdict !== 'same' && verdict !== 'diff')
                return { ok: false, error: 'bad-answer' };
            return record(question, question.options.map((item) => item.key).join('|'), verdict);
        },
        skip(id) {
            const found = find(id);
            if (found === undefined)
                return { ok: false, error: 'stale-question' };
            return record(found.question, '', 'skip');
        },
        backfillControl(action) {
            const backfill = options.backfill;
            if (backfill === undefined)
                return { ok: false, error: 'unavailable' };
            const state = backfill.status().status;
            if (action === 'start' || action === 'resume') {
                if (state === 'running')
                    return { ok: false, error: 'busy' };
                void backfill.run();
                return { ok: true, view: view() };
            }
            if (action === 'pause') {
                backfill.pause();
                return { ok: true, view: view() };
            }
            if (action === 'reset') {
                if (state === 'running')
                    return { ok: false, error: 'busy' };
                backfill.reset();
                return { ok: true, view: view() };
            }
            return { ok: false, error: 'bad-answer' };
        },
    };
}
