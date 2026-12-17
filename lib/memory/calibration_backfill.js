import { OWNER_SCOPE } from '../core/scope.js';
import { ensureCalibrationBackfillTable } from './db/calibration_backfill_ddl.js';
import { createRecallSampleStore, roleOfSample } from './recall_samples.js';
import { createRecallLabelStore } from './recall_labels.js';
import { buildCalibrationQuestions } from './calibration_questions.js';
import { contentBigrams } from './expand.js';
import { bigramsOf } from './grams.js';
import { queryHashOf } from './retrieval_trace.js';
export const MONTH_MIN_SAMPLES = 2;
export const MIN_PENDING_A = 10;
export const MIN_PENDING_B = 5;
function text(value) {
    return typeof value === 'string' ? value : '';
}
function num(value) {
    return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}
function ymOf(at) {
    return at.slice(0, 7);
}
function monthRange(fromYm, toYm) {
    if (!/^\d{4}-\d{2}$/.test(fromYm) || !/^\d{4}-\d{2}$/.test(toYm))
        return [];
    const [fromYear, fromMonth] = fromYm.split('-').map(Number);
    const [toYear, toMonth] = toYm.split('-').map(Number);
    if (!Number.isFinite(fromYear) || !Number.isFinite(fromMonth) || !Number.isFinite(toYear) || !Number.isFinite(toMonth))
        return [];
    let year = fromYear;
    let month = fromMonth;
    const out = [];
    for (let guard = 0; guard < 600; guard += 1) {
        const ym = `${year}-${String(month).padStart(2, '0')}`;
        if (ym > toYm)
            break;
        out.push(ym);
        month += 1;
        if (month > 12) {
            month = 1;
            year += 1;
        }
    }
    return out;
}
function isPureQuestion(value) {
    const trimmed = value.trim();
    if (trimmed === '')
        return true;
    if (/[?？]\s*$/u.test(trimmed))
        return true;
    return /^(什么|怎么|为什么|为何|哪|谁|几|多少|是不是|有没有|吗|呢|如何|何时|几点|可否|能否|请问)/u.test(trimmed);
}
function isAttachmentPlaceholder(value) {
    return /^\[(图片|文件|语音|视频|表情)[^\]]*\]$/u.test(value.trim());
}
function sampleOfQuery(query, prior, nowIso) {
    const queryTrim = query.text.trim();
    const queryHash = queryHashOf(queryTrim);
    if (queryTrim === '' || contentBigrams(queryTrim).length === 0)
        return undefined;
    const queryGrams = new Set(contentBigrams(queryTrim));
    const queryMs = Date.parse(query.at);
    const scored = [];
    for (const entry of prior) {
        if (entry.id === '' || entry.at === '' || entry.text.trim() === '')
            continue;
        if (entry.at > query.at)
            continue;
        if (entry.role !== 'user' && entry.role !== 'persona')
            continue;
        if (isAttachmentPlaceholder(entry.text))
            continue;
        if (isPureQuestion(entry.text))
            continue;
        if (queryHashOf(entry.text.trim()) === queryHash)
            continue;
        const candidateGrams = new Set(bigramsOf(entry.text.toLowerCase()));
        let overlap = 0;
        for (const gram of queryGrams)
            if (candidateGrams.has(gram))
                overlap += 1;
        const entryMs = Date.parse(entry.at);
        const hours = Number.isFinite(queryMs) && Number.isFinite(entryMs)
            ? Math.max(0, (queryMs - entryMs) / 3_600_000)
            : 24;
        const score = overlap * 10 + 1 / (1 + hours / 24);
        scored.push({ entry, score });
    }
    scored.sort((left, right) => right.score - left.score
        || right.entry.at.localeCompare(left.entry.at)
        || left.entry.id.localeCompare(right.entry.id));
    const options = scored.slice(0, 5).map(({ entry }) => ({
        key: `c:${entry.id}`,
        text: entry.text,
        at: entry.at,
        role: roleOfSample(entry.role),
    }));
    if (options.length < 2)
        return undefined;
    return {
        id: `${queryHash}:hist:${query.at}`,
        at: query.at,
        query: queryTrim,
        queryHash,
        scope: OWNER_SCOPE,
        origin: 'backfill',
        createdAt: nowIso,
        recalled: 0,
        options,
    };
}
export function createCalibrationBackfill(deps) {
    const db = deps.db.db;
    const now = deps.now ?? (() => new Date());
    const scope = deps.scope ?? OWNER_SCOPE;
    const sampleStore = createRecallSampleStore(deps.db);
    const labelStore = createRecallLabelStore(deps.db);
    ensureCalibrationBackfillTable(db);
    db.prepare('INSERT INTO calibration_backfill (scope) VALUES (?) ON CONFLICT(scope) DO NOTHING').run(scope);
    let running = false;
    let loopRunning = false;
    let paused = false;
    let stopped = false;
    const read = () => {
        const row = db.prepare(`SELECT scope, cursor_at, cursor_id, until_at, status, processed_queries, questions,
              skipped_insufficient, skipped_covered, attempts, last_batch_at, last_error, updated_at
         FROM calibration_backfill WHERE scope = ?`).get(scope);
        return {
            scope,
            cursor_at: text(row?.['cursor_at']),
            cursor_id: text(row?.['cursor_id']),
            until_at: text(row?.['until_at']),
            status: text(row?.['status']) || 'idle',
            processed_queries: num(row?.['processed_queries']),
            questions: num(row?.['questions']),
            skipped_insufficient: num(row?.['skipped_insufficient']),
            skipped_covered: num(row?.['skipped_covered']),
            attempts: num(row?.['attempts']),
            last_batch_at: text(row?.['last_batch_at']),
            last_error: text(row?.['last_error']),
            updated_at: text(row?.['updated_at']),
        };
    };
    const write = (row) => {
        db.prepare(`UPDATE calibration_backfill SET cursor_at = ?, cursor_id = ?, until_at = ?, status = ?,
         processed_queries = ?, questions = ?, skipped_insufficient = ?, skipped_covered = ?,
         attempts = ?, last_batch_at = ?, last_error = ?, updated_at = ?
       WHERE scope = ?`).run(row.cursor_at, row.cursor_id, row.until_at, row.status, row.processed_queries, row.questions, row.skipped_insufficient, row.skipped_covered, row.attempts, row.last_batch_at, row.last_error, row.updated_at, scope);
    };
    const entries = () => deps.chat.all()
        .filter((entry) => entry.id !== '' && entry.at !== '' && entry.text.trim() !== '')
        .slice()
        .sort((left, right) => left.at.localeCompare(right.at) || left.id.localeCompare(right.id));
    const queriesOf = (all, untilAt) => {
        const out = [];
        for (let index = 0; index < all.length; index += 1) {
            const entry = all[index];
            if (entry.role !== 'user')
                continue;
            if (entry.text.trim() === '')
                continue;
            if (contentBigrams(entry.text.trim()).length === 0)
                continue;
            if (untilAt !== '' && entry.at > untilAt)
                continue;
            out.push({ entry, index });
        }
        return out;
    };
    const coverageOf = (untilAt) => {
        const all = entries();
        const queries = queriesOf(all, untilAt);
        const samples = sampleStore.list().filter((sample) => sample.scope === OWNER_SCOPE);
        const labels = new Map(labelStore.list().map((label) => [label.id, label.verdict]));
        const questions = buildCalibrationQuestions(samples, labels);
        const startYm = queries.length === 0 ? '' : ymOf(queries[0].entry.at);
        const endYm = untilAt === '' ? ymOf(now().toISOString()) : ymOf(untilAt);
        const yms = startYm === '' ? [] : monthRange(startYm, endYm);
        const months = yms.map((ym) => ({ ym, samples: 0, pending: 0 }));
        const byYm = new Map(months.map((month) => [month.ym, month]));
        for (const sample of samples) {
            const month = byYm.get(ymOf(sample.at));
            if (month !== undefined)
                month.samples += 1;
        }
        for (const question of questions) {
            const month = byYm.get(ymOf(question.queryAt));
            if (month !== undefined)
                month.pending += 1;
        }
        return {
            months,
            emptyMonths: months.filter((month) => month.samples === 0).map((month) => month.ym),
            thinMonths: months.filter((month) => month.samples > 0 && month.samples < MONTH_MIN_SAMPLES).map((month) => month.ym),
            pendingA: questions.filter((question) => question.kind === 'A').length,
            pendingB: questions.filter((question) => question.kind === 'B').length,
        };
    };
    const needsBackfill = (coverage) => {
        if (coverage.months.some((month) => month.samples < MONTH_MIN_SAMPLES))
            return true;
        return coverage.pendingA < MIN_PENDING_A || coverage.pendingB < MIN_PENDING_B;
    };
    const status = () => {
        const row = read();
        const coverage = coverageOf(row.until_at);
        return {
            status: row.status || 'idle',
            processedQueries: row.processed_queries,
            questions: row.questions,
            skippedInsufficient: row.skipped_insufficient,
            skippedCovered: row.skipped_covered,
            cursorAt: row.cursor_at,
            untilAt: row.until_at,
            ...(row.last_batch_at === '' ? {} : { lastBatchAt: row.last_batch_at }),
            ...(row.last_error === '' ? {} : { lastError: row.last_error }),
            coverage,
        };
    };
    const tick = async () => {
        if (running || paused || stopped)
            return 'skipped';
        let row = read();
        if (row.status === 'done')
            return 'skipped';
        if (row.until_at === '') {
            row = { ...row, until_at: now().toISOString(), updated_at: now().toISOString() };
            write(row);
        }
        let coverage = coverageOf(row.until_at);
        if (!needsBackfill(coverage)) {
            row = { ...row, status: 'done', updated_at: now().toISOString() };
            write(row);
            return 'skipped';
        }
        const all = entries();
        const queries = queriesOf(all, row.until_at).filter((item) => item.entry.at > row.cursor_at || (item.entry.at === row.cursor_at && item.entry.id > row.cursor_id));
        if (queries.length === 0) {
            row = { ...row, status: 'done', updated_at: now().toISOString() };
            write(row);
            return 'skipped';
        }
        const batch = queries.slice(0, 30);
        const last = batch[batch.length - 1];
        running = true;
        try {
            row = { ...row, status: 'running', updated_at: now().toISOString() };
            write(row);
            let processed = 0;
            let addedQuestions = 0;
            let insufficient = 0;
            let covered = 0;
            const nowIso = now().toISOString();
            for (const item of batch) {
                if (paused || stopped)
                    break;
                const ym = ymOf(item.entry.at);
                const month = coverage.months.find((entry) => entry.ym === ym);
                const monthHasQuestions = month !== undefined && (month.pending > 0
                    || (coverage.pendingA >= MIN_PENDING_A && coverage.pendingB >= MIN_PENDING_B));
                if (month !== undefined && month.samples >= MONTH_MIN_SAMPLES && monthHasQuestions) {
                    covered += 1;
                    processed += 1;
                    continue;
                }
                const prior = all.slice(0, item.index);
                const sample = sampleOfQuery(item.entry, prior, nowIso);
                if (sample === undefined) {
                    insufficient += 1;
                    processed += 1;
                    continue;
                }
                if (sampleStore.add(sample)) {
                    addedQuestions += 2;
                    if (month !== undefined) {
                        month.samples += 1;
                        month.pending += 2;
                    }
                    coverage = { ...coverage, pendingA: coverage.pendingA + 1, pendingB: coverage.pendingB + 1 };
                }
                else {
                    covered += 1;
                }
                processed += 1;
            }
            if (paused || stopped) {
                row = { ...row, status: 'paused', updated_at: now().toISOString() };
                write(row);
                return 'done';
            }
            const remaining = queries.length - batch.length;
            const nextStatus = remaining > 0 ? 'idle' : 'done';
            row = {
                ...row,
                cursor_at: last.entry.at,
                cursor_id: last.entry.id,
                processed_queries: row.processed_queries + processed,
                questions: row.questions + addedQuestions,
                skipped_insufficient: row.skipped_insufficient + insufficient,
                skipped_covered: row.skipped_covered + covered,
                attempts: 0,
                last_error: '',
                last_batch_at: now().toISOString(),
                status: nextStatus,
                updated_at: now().toISOString(),
            };
            write(row);
            return 'done';
        }
        catch (error) {
            const attempts = row.attempts + 1;
            const message = error instanceof Error ? error.message : String(error);
            const nextStatus = attempts >= 3 ? 'paused' : 'error';
            row = {
                ...row,
                attempts,
                last_error: message.includes('aborted') ? '任务被中止，下次空闲重试' : message,
                status: nextStatus,
                updated_at: now().toISOString(),
            };
            write(row);
            if (nextStatus === 'paused')
                paused = true;
            return 'done';
        }
        finally {
            running = false;
        }
    };
    const run = async () => {
        if (loopRunning || running)
            return status();
        loopRunning = true;
        paused = false;
        stopped = false;
        const current = read();
        if (current.status === 'paused' || current.status === 'error' || current.attempts > 0) {
            write({ ...current, attempts: 0, last_error: '', status: 'idle', updated_at: now().toISOString() });
        }
        try {
            for (;;) {
                if (stopped || paused)
                    break;
                const outcome = await tick();
                if (outcome === 'skipped')
                    break;
                await new Promise((resolve) => setTimeout(resolve, 0));
            }
        }
        finally {
            loopRunning = false;
        }
        return status();
    };
    return {
        status,
        tick,
        run,
        pause: () => {
            paused = true;
            if (!running) {
                const row = read();
                if (row.status !== 'done' && row.status !== 'paused') {
                    write({ ...row, status: 'paused', updated_at: now().toISOString() });
                }
            }
        },
        reset: () => {
            if (running)
                return;
            paused = false;
            stopped = false;
            const row = read();
            write({
                ...row,
                cursor_at: '',
                cursor_id: '',
                until_at: '',
                status: 'idle',
                processed_queries: 0,
                questions: 0,
                skipped_insufficient: 0,
                skipped_covered: 0,
                attempts: 0,
                last_batch_at: '',
                last_error: '',
                updated_at: now().toISOString(),
            });
        },
        stop: () => { stopped = true; },
    };
}
