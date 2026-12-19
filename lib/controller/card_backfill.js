import { applyFactClaims } from './consolidation_fact_claims.js';
import { applySelfFacts } from './consolidation_facts.js';
import { extractCardBackfillWindow } from './card_backfill_extract.js';
import { ensureCardBackfillTable } from '../memory/db/card_backfill_ddl.js';
import { DEFAULT_WHO } from '../memory/events.js';
import { OWNER_SCOPE } from '../core/scope.js';
import { personOfScope } from '../core/identity.js';
const MAX_WINDOW_TURNS = 30;
const MAX_WINDOW_CHARS = 16_000;
const SILENCE_MS = 30 * 60 * 1000;
function text(value) {
    return typeof value === 'string' ? value : '';
}
function num(value) {
    return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}
function windowTurns(entries) {
    return entries.map((entry) => ({
        id: entry.id,
        at: entry.at,
        role: entry.role === 'persona' ? 'persona' : 'user',
        text: entry.text,
    }));
}
export function createCardBackfill(deps) {
    const db = deps.db;
    const now = deps.now ?? (() => new Date());
    const scope = deps.scope ?? OWNER_SCOPE;
    const extract = deps.extract ?? extractCardBackfillWindow;
    ensureCardBackfillTable(db);
    db.prepare(`INSERT INTO card_backfill (scope) VALUES (?) ON CONFLICT(scope) DO NOTHING`).run(scope);
    let running = false;
    let loopRunning = false;
    let paused = false;
    let stopped = false;
    const read = () => {
        const row = db.prepare(`SELECT scope, cursor_at, cursor_id, until_at, status, processed, candidates, cards, skipped,
              attempts, last_batch_at, last_error, updated_at
         FROM card_backfill WHERE scope = ?`).get(scope);
        return {
            scope,
            cursor_at: text(row?.['cursor_at']),
            cursor_id: text(row?.['cursor_id']),
            until_at: text(row?.['until_at']),
            status: text(row?.['status']) || 'idle',
            processed: num(row?.['processed']),
            candidates: num(row?.['candidates']),
            cards: num(row?.['cards']),
            skipped: num(row?.['skipped']),
            attempts: num(row?.['attempts']),
            last_batch_at: text(row?.['last_batch_at']),
            last_error: text(row?.['last_error']),
            updated_at: text(row?.['updated_at']),
        };
    };
    const write = (row) => {
        db.prepare(`UPDATE card_backfill SET cursor_at = ?, cursor_id = ?, until_at = ?, status = ?, processed = ?,
         candidates = ?, cards = ?, skipped = ?, attempts = ?, last_batch_at = ?, last_error = ?, updated_at = ?
       WHERE scope = ?`).run(row.cursor_at, row.cursor_id, row.until_at, row.status, row.processed, row.candidates, row.cards, row.skipped, row.attempts, row.last_batch_at, row.last_error, row.updated_at, scope);
    };
    const status = () => {
        const row = read();
        const entries = deps.chat.all().filter((entry) => entry.id !== '' && entry.at !== '' && entry.text.trim() !== '');
        const total = entries.length;
        const percent = total === 0 ? 0 : Math.min(100, Math.round((row.processed / total) * 100));
        const current = {
            status: row.status || 'idle',
            processed: row.processed,
            candidates: row.candidates,
            cards: row.cards,
            skipped: row.skipped,
            cursorAt: row.cursor_at,
            ...(row.last_batch_at === '' ? {} : { lastBatchAt: row.last_batch_at }),
            ...(row.last_error === '' ? {} : { lastError: row.last_error }),
            total,
            percent,
        };
        return current;
    };
    const notify = () => {
        deps.onStatus?.(status());
    };
    const ensureUntil = (row) => {
        if (row.until_at !== '')
            return row;
        const next = { ...row, until_at: now().toISOString(), updated_at: now().toISOString() };
        write(next);
        return next;
    };
    const allEntries = () => deps.chat.all()
        .filter((entry) => entry.id !== '' && entry.at !== '' && entry.text.trim() !== '' && (entry.role === 'user' || entry.role === 'persona'))
        .slice()
        .sort((left, right) => left.at.localeCompare(right.at) || left.id.localeCompare(right.id));
    const takeWindow = (row) => {
        const entries = allEntries().filter((entry) => entry.at <= row.until_at && (entry.at > row.cursor_at || (entry.at === row.cursor_at && entry.id > row.cursor_id)));
        if (entries.length === 0)
            return undefined;
        const picked = [];
        let chars = 0;
        let lastMs = 0;
        for (const entry of entries) {
            if (picked.length >= MAX_WINDOW_TURNS)
                break;
            const ms = Date.parse(entry.at);
            if (picked.length > 0 && Number.isFinite(ms) && Number.isFinite(lastMs) && ms - lastMs > SILENCE_MS)
                break;
            if (picked.length > 0 && chars + entry.text.length > MAX_WINDOW_CHARS)
                break;
            picked.push(entry);
            chars += entry.text.length;
            if (Number.isFinite(ms))
                lastMs = ms;
        }
        return { entries: picked, remaining: entries.length - picked.length };
    };
    const tick = async () => {
        if (running || paused || stopped)
            return 'skipped';
        let row = read();
        if (row.status === 'done' && row.cursor_at !== '' && row.until_at !== '') {
            const stamp = now().toISOString();
            const until = stamp > row.until_at ? stamp : row.until_at;
            const next = { ...row, until_at: until };
            if (takeWindow(next) === undefined)
                return 'skipped';
            row = { ...next, status: 'idle', updated_at: stamp };
        }
        if (row.until_at === '')
            row = ensureUntil(row);
        const window = takeWindow(row);
        if (window === undefined) {
            if (row.status !== 'done') {
                row = { ...row, status: 'done', updated_at: now().toISOString() };
                write(row);
                notify();
            }
            return 'skipped';
        }
        const last = window.entries[window.entries.length - 1];
        const entries = window.entries;
        running = true;
        try {
            row = { ...row, status: 'running', updated_at: now().toISOString() };
            write(row);
            notify();
            const onlyWake = entries.every((entry) => entry.src === 'wake');
            if (onlyWake) {
                const nextStatus = window.remaining > 0 ? 'idle' : 'done';
                row = {
                    ...row,
                    cursor_at: last.at,
                    cursor_id: last.id,
                    processed: row.processed + entries.length,
                    attempts: 0,
                    last_error: '',
                    last_batch_at: now().toISOString(),
                    status: nextStatus,
                    updated_at: now().toISOString(),
                };
                write(row);
                notify();
                return 'done';
            }
            const turns = windowTurns(entries);
            const beforeActive = deps.factGuard?.claimStore.counts().active ?? 0;
            const result = await extract({
                infer: deps.infer,
                ...(deps.factGuard === undefined ? {} : { factGuard: deps.factGuard }),
                turns,
                who: DEFAULT_WHO,
                scope,
                from: entries[0].at,
                to: last.at,
                ...(deps.pronoun === undefined ? {} : { pronoun: deps.pronoun }),
            });
            if (!result.ok) {
                const transient = result.failure === 'timeout' || result.failure === 'queue-full' || result.reason.includes('aborted');
                if (transient) {
                    row = {
                        ...row,
                        last_error: '模型队列已满/超时，下次空闲重试',
                        status: 'idle',
                        updated_at: now().toISOString(),
                    };
                    write(row);
                    notify();
                    return 'skipped';
                }
                const attempts = row.attempts + 1;
                if (attempts >= 3) {
                    const nextStatus = window.remaining > 0 ? 'idle' : 'done';
                    row = {
                        ...row,
                        cursor_at: last.at,
                        cursor_id: last.id,
                        processed: row.processed + entries.length,
                        skipped: row.skipped + 1,
                        attempts: 0,
                        last_batch_at: now().toISOString(),
                        last_error: '',
                        status: nextStatus,
                        updated_at: now().toISOString(),
                    };
                    write(row);
                    notify();
                    return 'done';
                }
                row = {
                    ...row,
                    attempts,
                    last_error: result.reason,
                    status: 'idle',
                    updated_at: now().toISOString(),
                };
                write(row);
                notify();
                return 'done';
            }
            const factCandidates = result.facts;
            const activeFacts = factCandidates.filter((item) => item.review?.status === 'active');
            if (deps.factGuard !== undefined) {
                applyFactClaims({ factClaims: deps.factGuard.claimStore }, factCandidates, activeFacts, scope, personOfScope(scope), now().toISOString(), { skipRejected: true });
            }
            const appliedSelf = applySelfFacts(deps.subjective, result.selfFacts);
            const afterActive = deps.factGuard?.claimStore.counts().active ?? 0;
            const addedCards = Math.max(0, afterActive - beforeActive) + appliedSelf;
            const nextStatus = window.remaining > 0 ? 'idle' : 'done';
            row = {
                ...row,
                cursor_at: last.at,
                cursor_id: last.id,
                processed: row.processed + entries.length,
                candidates: row.candidates + factCandidates.length + result.selfFacts.length,
                cards: row.cards + addedCards,
                attempts: 0,
                last_error: '',
                last_batch_at: now().toISOString(),
                status: nextStatus,
                updated_at: now().toISOString(),
            };
            write(row);
            notify();
            return 'done';
        }
        catch (error) {
            const attempts = row.attempts + 1;
            const nextStatus = attempts >= 3 ? 'paused' : 'idle';
            row = {
                ...row,
                attempts,
                last_error: error instanceof Error ? error.message : String(error),
                status: nextStatus,
                updated_at: now().toISOString(),
            };
            write(row);
            if (nextStatus === 'paused')
                paused = true;
            notify();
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
        if (current.status === 'paused') {
            write({ ...current, attempts: 0, status: 'idle', updated_at: now().toISOString() });
            notify();
        }
        try {
            for (;;) {
                if (stopped || paused)
                    break;
                const outcome = await tick();
                if (outcome === 'skipped')
                    break;
                await Promise.resolve();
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
                    notify();
                }
            }
        },
        reset: () => {
            paused = false;
            stopped = false;
            const row = read();
            write({
                ...row,
                cursor_at: '',
                cursor_id: '',
                until_at: '',
                status: 'idle',
                processed: 0,
                candidates: 0,
                cards: 0,
                skipped: 0,
                attempts: 0,
                last_batch_at: '',
                last_error: '',
                updated_at: now().toISOString(),
            });
            notify();
        },
        stop: () => { stopped = true; },
    };
}
