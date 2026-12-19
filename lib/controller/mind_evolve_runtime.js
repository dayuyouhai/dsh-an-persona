import { LEDGER_KEYS } from '../memory/db/ledger.js';
import { ripeClusters } from '../memory/mind_stage.js';
import { block } from '../llm/prompt_blocks.js';
import { localDay } from '../core/time.js';
import { buildMindEvolvePrompt, parseMindEvolveOutput } from './mind_evolve_prompt.js';
const GLOBAL_COOLDOWN_MS = 2 * 60 * 60 * 1000;
const CLUSTER_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const BASE_RUNS_PER_DAY = 3;
const BACKLOG_RUNS_PER_DAY = 6;
const BACKLOG_THRESHOLD = 2;
const STALL_HOURS = 36;
const TRACE_NAME = 'mind_evolve';
const CLUSTER_MARKS_LIMIT = 30;
function trimClusters(clusters) {
    const entries = Object.entries(clusters);
    if (entries.length <= CLUSTER_MARKS_LIMIT)
        return clusters;
    const kept = [...entries].sort((left, right) => left[1].at.localeCompare(right[1].at)).slice(-CLUSTER_MARKS_LIMIT);
    return Object.fromEntries(kept);
}
function pendingOf(ripe, clusters, now) {
    return ripe.filter((cluster) => {
        const mark = clusters[cluster.headId];
        if (mark === undefined)
            return true;
        const at = Date.parse(mark.at);
        return Number.isNaN(at) || now - at >= CLUSTER_COOLDOWN_MS;
    });
}
function capOf(pendingCount) {
    return pendingCount >= BACKLOG_THRESHOLD ? BACKLOG_RUNS_PER_DAY : BASE_RUNS_PER_DAY;
}
function sortPending(pending) {
    return [...pending].sort((left, right) => right.independentHits - left.independentHits ||
        left.firstAt.localeCompare(right.firstAt) ||
        left.headId.localeCompare(right.headId));
}
export function createMindEvolveRuntime(deps) {
    const key = LEDGER_KEYS.mindEvolve;
    const blockedOf = () => {
        if (deps.ledger.broken(key))
            return 'ledger-broken';
        if (deps.infer().available('mind_evolve') === false)
            return 'no-model';
        return undefined;
    };
    const pick = (now) => {
        if (deps.ledger.broken(key))
            return undefined;
        const state = deps.ledger.read(key) ?? {};
        if (deps.infer().available('mind_evolve') === false)
            return undefined;
        const lastMs = state.lastAt === undefined ? Number.NaN : Date.parse(state.lastAt);
        if (Number.isFinite(lastMs) && now - lastMs < GLOBAL_COOLDOWN_MS)
            return undefined;
        const ripe = ripeClusters(deps.mind.all(), now);
        const pending = pendingOf(ripe, state.clusters ?? {}, now);
        if (pending.length === 0)
            return undefined;
        const dayKey = localDay(new Date(now).toISOString(), now);
        const runsToday = state.dayKey === dayKey ? state.dayRuns ?? 0 : 0;
        if (runsToday >= capOf(pending.length))
            return undefined;
        const first = sortPending(pending)[0];
        return first === undefined ? undefined : { cluster: first, dayKey };
    };
    return {
        dueAt() {
            const now = deps.now();
            return pick(now) === undefined ? undefined : now;
        },
        status() {
            const now = deps.now();
            const entries = deps.mind.all();
            const state = deps.ledger.read(key) ?? {};
            const ripe = ripeClusters(entries, now);
            const pending = pendingOf(ripe, state.clusters ?? {}, now);
            const dayKey = localDay(new Date(now).toISOString(), now);
            const runsToday = state.dayKey === dayKey ? state.dayRuns ?? 0 : 0;
            const dailyCap = capOf(pending.length);
            const oldest = Math.min(...pending.map((cluster) => Date.parse(cluster.firstAt)).filter(Number.isFinite));
            const oldestRipeHours = pending.length === 0 || !Number.isFinite(oldest)
                ? undefined
                : Math.round(10 * Math.max(0, now - oldest) / 3_600_000) / 10;
            const blocked = blockedOf();
            const lastMs = state.lastAt === undefined ? undefined : Date.parse(state.lastAt);
            const stalled = ripe.length > 0 && lastMs !== undefined && !Number.isNaN(lastMs) && now - lastMs > STALL_HOURS * 3_600_000;
            return {
                state: blocked !== undefined ? 'blocked' : stalled ? 'stalled' : 'idle',
                ...(blocked === undefined ? {} : { blocked }),
                ...(state.lastAt === undefined ? {} : { lastAt: state.lastAt }),
                ...(state.lastMove === undefined ? {} : { lastMove: state.lastMove }),
                ...(state.lastError === undefined ? {} : { lastError: state.lastError }),
                ripeCount: ripe.length,
                pendingRipeCount: pending.length,
                ...(oldestRipeHours === undefined ? {} : { oldestRipeHours }),
                runsToday,
                dailyCap,
                stalled,
            };
        },
        async run() {
            try {
                const now = deps.now();
                const picked = pick(now);
                if (picked === undefined)
                    return 'skipped';
                const atIso = new Date(now).toISOString();
                const prompt = buildMindEvolvePrompt(picked.cluster, now);
                const started = deps.now();
                const result = await deps.infer().run({
                    purpose: 'mind_evolve',
                    systemBlocks: [block('mind.evolve.system', prompt.system)],
                    blocks: [block('mind.evolve.material', prompt.material), block('mind.evolve.prompt', prompt.prompt)],
                    temperature: 0.5,
                    maxTokens: 700,
                });
                if (!result.ok) {
                    deps.debugLog.write({
                        at: atIso, kind: 'consolidate', trigger: TRACE_NAME, traceId: picked.cluster.headId,
                        reason: result.reason, ms: deps.now() - started,
                    });
                    const noted = deps.ledger.update(key, (current) => ({ ...current, lastError: result.reason }));
                    void noted;
                    return 'retry';
                }
                const parsed = parseMindEvolveOutput(result.text, picked.cluster);
                let move;
                let note;
                if (!parsed.ok) {
                    move = 'bad-output';
                    note = parsed.reason;
                }
                else {
                    const outcome = deps.mind.evolve(picked.cluster.headId, parsed.move);
                    if (!outcome.ok && outcome.code === 'stale') {
                        const saved = deps.ledger.update(key, (current) => ({
                            ...current,
                            lastAt: atIso,
                            lastMove: 'rest',
                            dayKey: picked.dayKey,
                            dayRuns: current?.dayKey === picked.dayKey ? (current.dayRuns ?? 0) + 1 : 1,
                            runs: (current?.runs ?? 0) + 1,
                            lastError: 'stale',
                        }));
                        if (saved === undefined)
                            return 'retry';
                        deps.debugLog.write({
                            at: atIso, kind: 'consolidate', trigger: TRACE_NAME, traceId: picked.cluster.headId,
                            model: result.model, system: result.system, sent: result.user, raw: result.text,
                            action: 'rest', reason: 'stale', ms: deps.now() - started,
                        });
                        return 'ran';
                    }
                    if (!outcome.ok) {
                        move = 'rejected';
                        note = outcome.reason;
                    }
                    else {
                        move = outcome.applied;
                    }
                }
                const saved = deps.ledger.update(key, (current) => {
                    const next = {
                        ...current,
                        lastAt: atIso,
                        lastMove: move,
                        dayKey: picked.dayKey,
                        dayRuns: current?.dayKey === picked.dayKey ? (current.dayRuns ?? 0) + 1 : 1,
                        runs: (current?.runs ?? 0) + 1,
                        lastError: undefined,
                        lastNote: note,
                        clusters: trimClusters({
                            ...(current?.clusters ?? {}),
                            [picked.cluster.headId]: { at: atIso, move, ...(note === undefined ? {} : { note }) },
                        }),
                    };
                    return next;
                });
                if (saved === undefined)
                    return 'retry';
                deps.debugLog.write({
                    at: atIso, kind: 'consolidate', trigger: TRACE_NAME, traceId: picked.cluster.headId,
                    model: result.model, system: result.system, sent: result.user, raw: result.text,
                    action: move, ...(note === undefined ? {} : { reason: note }), ms: deps.now() - started,
                });
                return 'ran';
            }
            catch (error) {
                try {
                    const reason = error instanceof Error ? error.message : String(error);
                    deps.ledger.update(key, (current) => ({ ...current, lastError: reason }));
                }
                catch {
                }
                return 'retry';
            }
        },
    };
}
