import { clampWeight, isLiveMind, mindId, pruneMind } from './mind.js';
import { liveClusters, normalizeCluster, validCounter } from './mind_stage.js';
export function cleanQuestions(value) {
    if (!Array.isArray(value))
        return [];
    const out = [];
    for (const item of value) {
        if (typeof item !== 'string')
            continue;
        const text = item.replace(/\s+/gu, ' ').trim().slice(0, 80);
        if (text === '' || out.includes(text))
            continue;
        out.push(text);
        if (out.length >= 2)
            break;
    }
    return out;
}
function msOf(iso) {
    const ms = Date.parse(iso);
    return Number.isNaN(ms) ? Date.now() : ms;
}
function taken(entries, kind, text, id) {
    return entries.some((entry) => entry.id === id || (entry.kind === kind && entry.text === text));
}
function clusterFor(entries, headId) {
    return liveClusters(entries).find((cluster) => cluster.headId === headId);
}
export function applyMindMove(entries, headId, move, now) {
    if (move.move === 'rest')
        return { entries, applied: 'rest' };
    const cluster = clusterFor(entries, headId);
    if (cluster === undefined || cluster.entries.length === 0) {
        return { entries, applied: 'rest', rejected: 'stale' };
    }
    if (move.move === 'derive') {
        const text = move.text.trim().slice(0, 120);
        if (text.length < 2)
            return { entries, applied: 'rest', rejected: 'empty' };
        const id = mindId('thought', text);
        if (taken(entries, 'thought', text, id))
            return { entries, applied: 'rest', rejected: 'duplicate' };
        const base = normalizeCluster(entries, cluster.headId);
        const questions = cleanQuestions(move.questions).slice(0, 1);
        const counter = validCounter(move.counter);
        const next = {
            id,
            kind: 'thought',
            text,
            why: (move.why ?? '').trim().slice(0, 80),
            basedOn: [],
            weight: 3,
            hits: 1,
            firstAt: now,
            lastAt: now,
            mentionCount: 0,
            clusterId: cluster.headId,
            derivedFrom: cluster.headId,
            ...(questions.length === 0 ? {} : { openQuestions: questions }),
            ...(counter === undefined ? {} : { counter }),
        };
        const merged = [...base, next];
        return { entries: pruneMind(merged, msOf(now), new Set([id])), applied: 'derived', id };
    }
    if (move.move === 'converge') {
        const allowed = !cluster.kinds.some((kind) => kind !== 'thought' && kind !== 'thread');
        const product = cluster.threadFirstAt !== undefined ? 'stance' : 'thread';
        if (!allowed || move.kind !== product)
            return { entries, applied: 'rest', rejected: 'kind-mismatch' };
        const why = move.why.trim().slice(0, 80);
        if (why === '')
            return { entries, applied: 'rest', rejected: 'missing-why' };
        const text = move.text.trim().slice(0, 120);
        if (text.length < 2)
            return { entries, applied: 'rest', rejected: 'empty' };
        const id = mindId(move.kind, text);
        if (taken(entries, move.kind, text, id))
            return { entries, applied: 'rest', rejected: 'duplicate' };
        const counter = validCounter(move.counter);
        if (move.kind === 'stance' && counter === undefined) {
            return { entries, applied: 'rest', rejected: 'missing-counter' };
        }
        const questions = cleanQuestions(move.questions);
        if (move.kind === 'thread' && questions.length === 0) {
            return { entries, applied: 'rest', rejected: 'missing-questions' };
        }
        const maxWeight = Math.max(...cluster.entries.map((entry) => entry.weight));
        const active = new Set(cluster.entries.map((entry) => entry.id));
        const next = {
            id,
            kind: move.kind,
            text,
            why,
            basedOn: [],
            weight: clampWeight(Math.max(3, Math.min(5, maxWeight))),
            hits: 1,
            firstAt: now,
            lastAt: now,
            mentionCount: 0,
            ...(questions.length === 0 ? {} : { openQuestions: questions }),
            ...(counter === undefined ? {} : { counter }),
        };
        const retired = entries.map((entry) => active.has(entry.id) && isLiveMind(entry) ? { ...entry, supersededBy: id } : entry);
        const merged = [...retired, next];
        return { entries: pruneMind(merged, msOf(now), new Set([id])), applied: 'converged', id };
    }
    const active = new Set(cluster.entries.map((entry) => entry.id));
    const settled = entries.map((entry) => active.has(entry.id) && isLiveMind(entry) ? { ...entry, settledAt: now } : entry);
    return { entries: settled, applied: 'settled' };
}
