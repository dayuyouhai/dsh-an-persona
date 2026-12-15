import { DEFAULT_WHO } from '../memory/events.js';
import { scopeKind } from '../core/scope.js';
import { localDateKey } from '../core/time.js';
import { entriesFor, pendingRuns } from './consolidation_coverage.js';
const DEFAULT_MAX_TURNS = 30;
const MIN_MAX_TURNS = 10;
const MAX_MAX_TURNS = 60;
export function clampMaxTurns(value) {
    if (value === undefined || !Number.isFinite(value))
        return DEFAULT_MAX_TURNS;
    return Math.round(Math.min(MAX_MAX_TURNS, Math.max(MIN_MAX_TURNS, value)));
}
export const SEGMENT_GAP_MINUTES = 20;
const MIN_TURNS = 2;
const REUNION_GAP_MS = 7 * 24 * 60 * 60_000;
const DEFAULT_MAX_INTERVAL_MINUTES = 360;
const MIN_MAX_INTERVAL_MINUTES = 60;
const MAX_MAX_INTERVAL_MINUTES = 24 * 60;
const KEEP_TAIL_TURNS = 8;
export function clampIntervalMinutes(value) {
    if (value === undefined || !Number.isFinite(value))
        return DEFAULT_MAX_INTERVAL_MINUTES;
    return Math.round(Math.min(MAX_MAX_INTERVAL_MINUTES, Math.max(MIN_MAX_INTERVAL_MINUTES, value)));
}
export function createPlanner(ctx) {
    const { deps, wmFor, chatFor, now, lastRunAt, auditedScopes, bootAt } = ctx;
    const idleMs = SEGMENT_GAP_MINUTES * 60_000;
    const orderedScopes = (options) => {
        const raw = options.force === true || options.flush === true
            ? [DEFAULT_WHO]
            : options.scope !== undefined
                ? [options.scope]
                : (deps.scopes?.() ?? [DEFAULT_WHO]);
        const list = raw
            .map((scope) => scope.trim())
            .filter((scope, index, all) => scope !== '' && all.indexOf(scope) === index)
            .filter((scope) => scope === DEFAULT_WHO || scopeKind(scope) === 'person');
        const keys = new Map();
        for (const scope of list) {
            const wm = wmFor(scope);
            keys.set(scope, wm?.holes()[0]?.from ?? wm?.lastAt() ?? '');
        }
        return list.sort((a, b) => {
            const la = keys.get(a) ?? '';
            const lb = keys.get(b) ?? '';
            if (la !== lb)
                return la < lb ? -1 : 1;
            if (a === DEFAULT_WHO)
                return -1;
            if (b === DEFAULT_WHO)
                return 1;
            return a < b ? -1 : 1;
        });
    };
    const planFor = (scope, maxTurns, maxIntervalMs, options) => {
        const wm = wmFor(scope);
        const chat = chatFor(scope);
        if (wm === undefined || chat === undefined)
            return undefined;
        const consolidatedAt = wm.lastAt();
        const entries = entriesFor(chat, maxTurns * 4 + KEEP_TAIL_TURNS * 2, consolidatedAt);
        if (!auditedScopes.has(scope)) {
            auditedScopes.add(scope);
            wm.audit({ entries, events: deps.events.all(scope) });
        }
        const holes = wm.holes();
        const isPending = (at) => {
            if (consolidatedAt === '')
                return true;
            if (at > consolidatedAt)
                return true;
            const ms = Date.parse(at);
            return Number.isFinite(ms) && holes.some((hole) => {
                const from = Date.parse(hole.from);
                const to = Date.parse(hole.to);
                return Number.isFinite(from) && Number.isFinite(to) && ms >= from && ms <= to;
            });
        };
        const runs = pendingRuns(entries, isPending, consolidatedAt);
        const today = localDateKey(now());
        const paused = wm.skipped()
            .filter((range) => {
            const at = Date.parse(range.at);
            if (!Number.isFinite(at) || at < bootAt)
                return false;
            return localDateKey(at) === today;
        })
            .map((range) => range.from);
        const planRun = (candidate) => {
            const pending = candidate.entries;
            const starts = [];
            for (let index = 0; index < pending.length; index += 1) {
                const entry = pending[index];
                if (entry !== undefined && entry.role === 'user')
                    starts.push(index);
            }
            const lastEntry = pending[pending.length - 1];
            const startup = !lastRunAt.has(scope);
            if (starts.length === 0) {
                return { scope, wm, pending: pending.slice(0, pending.length), endIndex: pending.length, boundary: 'silent', startup };
            }
            const complete = lastEntry?.role === 'persona' ? starts.length : starts.length - 1;
            if (complete < 1)
                return undefined;
            const marks = !candidate.insideHole && scope === DEFAULT_WHO
                ? deps.marks?.pending(consolidatedAt) ?? []
                : [];
            const lastMark = marks[marks.length - 1];
            const marked = lastMark !== undefined && complete >= 1;
            const lastMs = lastEntry === undefined ? Number.NaN : Date.parse(lastEntry.at);
            const quiet = Number.isFinite(lastMs) && Math.max(0, now() - lastMs) >= idleMs;
            const sinceRun = Math.max(0, now() - (lastRunAt.get(scope) ?? 0));
            const dueByInterval = !candidate.insideHole && !startup && sinceRun >= maxIntervalMs;
            const atLimit = complete >= maxTurns;
            const gapMs = candidate.previousAt === ''
                ? 0
                : Date.parse(pending[0]?.at ?? '') - Date.parse(candidate.previousAt);
            const reunion = candidate.previousAt !== '' && Number.isFinite(gapMs) && gapMs >= REUNION_GAP_MS;
            const fresh = scope !== DEFAULT_WHO && deps.hasCard?.(scope) === false;
            const minTurns = candidate.insideHole || marked || reunion || fresh ? 1 : MIN_TURNS;
            if (!candidate.insideHole && options.force !== true && options.flush !== true) {
                if (!marked && !dueByInterval && !quiet && !startup)
                    return undefined;
                if (complete < minTurns)
                    return undefined;
            }
            let endIndex = starts[complete] ?? pending.length;
            const completeEnd = endIndex;
            let boundary = 'end';
            if (options.force === true || options.flush === true) {
                boundary = options.flush === true ? 'flush' : 'force';
                endIndex = starts[Math.min(complete, maxTurns)] ?? completeEnd;
            }
            else if (candidate.insideHole) {
                boundary = 'repair';
                endIndex = starts[Math.min(complete, maxTurns)] ?? completeEnd;
            }
            else if (marked && lastMark !== undefined) {
                boundary = 'mark';
                const markTurn = pending.filter((entry) => entry.role === 'user' && entry.at <= lastMark.at).length;
                const cut = starts[markTurn] ?? completeEnd;
                if (cut > 0)
                    endIndex = Math.min(cut, completeEnd);
            }
            else if (reunion) {
                boundary = 'reunion';
                endIndex = starts[Math.min(complete, maxTurns)] ?? completeEnd;
            }
            else {
                const nextEntry = pending[completeEnd];
                const beforeNext = pending[completeEnd - 1];
                const boundaryGap = nextEntry?.role === 'user' &&
                    beforeNext !== undefined &&
                    Date.parse(nextEntry.at) - Date.parse(beforeNext.at) > idleMs;
                if (boundaryGap) {
                    boundary = 'gap';
                }
                else {
                    const minCut = starts[MIN_TURNS] ?? completeEnd;
                    for (let index = endIndex - 1; index >= minCut; index -= 1) {
                        const previous = pending[index - 1];
                        const current = pending[index];
                        if (previous === undefined || current === undefined)
                            continue;
                        if (current.role !== 'user')
                            continue;
                        if (Date.parse(current.at) - Date.parse(previous.at) > idleMs) {
                            boundary = 'gap';
                            endIndex = index;
                            break;
                        }
                    }
                }
                if (endIndex === completeEnd && boundary !== 'gap') {
                    if (atLimit && (dueByInterval || quiet)) {
                        boundary = 'cap';
                        endIndex = starts[maxTurns] ?? completeEnd;
                    }
                    else if (quiet) {
                        boundary = 'end';
                    }
                    else if (dueByInterval) {
                        const safeTake = complete - KEEP_TAIL_TURNS;
                        if (safeTake < MIN_TURNS)
                            return undefined;
                        boundary = 'safety';
                        endIndex = starts[safeTake] ?? completeEnd;
                    }
                    else {
                        return undefined;
                    }
                }
            }
            return { scope, wm, pending: pending.slice(0, endIndex), endIndex, boundary, startup };
        };
        for (const candidate of runs) {
            if (paused.includes(candidate.entries[0]?.at ?? ''))
                continue;
            const plan = planRun(candidate);
            if (plan !== undefined)
                return plan;
        }
        return undefined;
    };
    return { orderedScopes, planFor };
}
