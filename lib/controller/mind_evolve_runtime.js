import { LEDGER_KEYS } from '../memory/db/ledger.js';
import { liveClusters, ripeClusters } from '../memory/mind_stage.js';
import { block } from '../llm/prompt_blocks.js';
import { localDay } from '../core/time.js';
import { buildMindEvolvePrompt, parseMindEvolveOutput } from './mind_evolve_prompt.js';
const GLOBAL_COOLDOWN_MS = 2 * 60 * 60 * 1000;
const CLUSTER_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const BASE_ACTIONS_PER_DAY = 12;
const BACKLOG_ACTIONS_PER_DAY = 24;
const BACKLOG_THRESHOLD = 2;
const BATCH = 5;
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
    return pendingCount >= BACKLOG_THRESHOLD ? BACKLOG_ACTIONS_PER_DAY : BASE_ACTIONS_PER_DAY;
}
function sortPending(pending) {
    return [...pending].sort((left, right) => right.independentHits - left.independentHits ||
        left.firstAt.localeCompare(right.firstAt) ||
        left.headId.localeCompare(right.headId));
}
function leftOf(state, dayKey, pendingCount) {
    const actions = state.dayKey === dayKey ? state.dayActions ?? 0 : 0;
    return Math.max(0, capOf(pendingCount) - actions);
}
function isAction(move) {
    return move === 'derived' || move === 'converged' || move === 'settled';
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
    const pickMany = (now, limit) => {
        if (deps.ledger.broken(key))
            return undefined;
        if (deps.infer().available('mind_evolve') === false)
            return undefined;
        const state = deps.ledger.read(key) ?? {};
        const lastMs = state.lastAt === undefined ? Number.NaN : Date.parse(state.lastAt);
        if (Number.isFinite(lastMs) && now - lastMs < GLOBAL_COOLDOWN_MS)
            return undefined;
        const ripe = ripeClusters(deps.mind.all(), now);
        const pending = pendingOf(ripe, state.clusters ?? {}, now);
        if (pending.length === 0)
            return undefined;
        const dayKey = localDay(new Date(now).toISOString(), now);
        const left = leftOf(state, dayKey, pending.length);
        if (left <= 0)
            return undefined;
        const clusters = sortPending(pending).slice(0, Math.min(limit, left));
        return clusters.length === 0 ? undefined : { clusters, dayKey, left };
    };
    const record = (dayKey, headId, move, note, error) => {
        const atIso = new Date(deps.now()).toISOString();
        const success = isAction(move);
        const saved = deps.ledger.update(key, (current) => {
            const same = current?.dayKey === dayKey;
            const runs = same ? (current.dayRuns ?? 0) + 1 : 1;
            const actions = success ? (same ? (current.dayActions ?? 0) + 1 : 1) : same ? current.dayActions ?? 0 : 0;
            return {
                ...current,
                lastAt: atIso,
                lastMove: move,
                dayKey,
                dayRuns: runs,
                dayActions: actions,
                runs: (current?.runs ?? 0) + 1,
                lastError: error,
                lastNote: note,
                clusters: trimClusters({
                    ...(current?.clusters ?? {}),
                    [headId]: { at: atIso, move, ...(note === undefined ? {} : { note }) },
                }),
            };
        });
        return saved !== undefined;
    };
    const runOne = async (cluster, dayKey) => {
        const nowIso = new Date(deps.now()).toISOString();
        const prompt = buildMindEvolvePrompt(cluster, deps.now());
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
                at: nowIso, kind: 'consolidate', trigger: TRACE_NAME, traceId: cluster.headId,
                reason: result.reason, ms: deps.now() - started,
            });
            deps.ledger.update(key, (current) => ({ ...current, lastError: result.reason }));
            return 'retry';
        }
        const parsed = parseMindEvolveOutput(result.text, cluster);
        let move;
        let note;
        if (!parsed.ok) {
            move = 'bad-output';
            note = parsed.reason;
        }
        else {
            const outcome = deps.mind.evolve(cluster.headId, parsed.move);
            if (!outcome.ok && outcome.code === 'stale') {
                const saved = record(dayKey, cluster.headId, 'rest', 'stale', 'stale');
                if (!saved)
                    return 'retry';
                deps.debugLog.write({
                    at: nowIso, kind: 'consolidate', trigger: TRACE_NAME, traceId: cluster.headId,
                    model: result.model, system: result.system, sent: result.user, raw: result.text,
                    action: 'rest', reason: 'stale', ms: deps.now() - started,
                });
                return 'ok';
            }
            if (!outcome.ok) {
                move = 'rejected';
                note = outcome.reason;
            }
            else {
                move = outcome.applied;
            }
        }
        const saved = record(dayKey, cluster.headId, move, note, undefined);
        if (!saved)
            return 'retry';
        deps.debugLog.write({
            at: nowIso, kind: 'consolidate', trigger: TRACE_NAME, traceId: cluster.headId,
            model: result.model, system: result.system, sent: result.user, raw: result.text,
            action: move, ...(note === undefined ? {} : { reason: note }), ms: deps.now() - started,
        });
        return 'ok';
    };
    return {
        dueAt() {
            const now = deps.now();
            return pickMany(now, 1) === undefined ? undefined : now;
        },
        status() {
            const now = deps.now();
            const entries = deps.mind.all();
            const state = deps.ledger.read(key) ?? {};
            const ripe = ripeClusters(entries, now);
            const pending = pendingOf(ripe, state.clusters ?? {}, now);
            const dayKey = localDay(new Date(now).toISOString(), now);
            const attemptsToday = state.dayKey === dayKey ? state.dayRuns ?? 0 : 0;
            const actionsToday = state.dayKey === dayKey ? state.dayActions ?? 0 : 0;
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
                actionsToday,
                attemptsToday,
                runsToday: attemptsToday,
                dailyCap,
                batchSize: BATCH,
                stalled,
            };
        },
        async run() {
            try {
                const batch = pickMany(deps.now(), BATCH);
                if (batch === undefined)
                    return 'skipped';
                let ok = 0;
                let retry = 0;
                let tried = 0;
                for (const cluster of batch.clusters) {
                    const heads = new Set(liveClusters(deps.mind.all()).map((live) => live.headId));
                    if (!heads.has(cluster.headId))
                        continue;
                    tried += 1;
                    const outcome = await runOne(cluster, batch.dayKey);
                    if (outcome === 'ok')
                        ok += 1;
                    else if (outcome === 'retry')
                        retry += 1;
                }
                if (ok > 0)
                    return 'ran';
                if (retry > 0)
                    return 'retry';
                return tried === 0 ? 'skipped' : 'ran';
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
