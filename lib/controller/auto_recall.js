import { parseTimeIntent, wantsRecordByTime } from '../memory/time_intent.js';
import { contentKeyOf, usableHit } from '../memory/recall_rerank.js';
import { createRecallStore } from '../memory/recall_store.js';
import { compileEvidence, emptyEvidence, appendAmbient, } from '../memory/evidence_pack.js';
import { createSessionLearn, sessionLearnQuery, } from '../memory/session_learn.js';
import { routeObject } from '../memory/object_route.js';
import { objectPack } from '../memory/object_evidence.js';
export const RECALL_WINDOW_DAYS = 3;
export const RECALL_MAX = 5;
const MUTE_MS = 10 * 60_000;
const KEEP_POINTERS = 20;
const EMPTY_SOUND = /^[嗯啊哦呀哈啦吧呢哇欸嘿诶]+$/u;
export function autoRecallDepsOf(deps) {
    return {
        ...(deps.lookup.knowledgeGet === undefined ? {} : { knowledgeGet: deps.lookup.knowledgeGet }),
        ...(deps.lookup.chat.byKeys === undefined
            ? {}
            : { chatByKey: (key) => deps.lookup.chat.byKeys?.([key])[0] }),
        ...(deps.lookup.summary === undefined ? {} : { summary: deps.lookup.summary }),
        ...(deps.evidenceMax === undefined ? {} : { evidenceMax: deps.evidenceMax }),
    };
}
export function emptyAutoRecall(note) {
    return {
        evidence: emptyEvidence(),
        relevant: [],
        recentEvents: [],
        sessionLearn: [],
        ...(note === undefined ? {} : { note }),
    };
}
export function autoRecallTrace(result) {
    const evidence = result.evidence ?? emptyEvidence();
    return {
        relevant: (result.relevant ?? []).length,
        recent: (result.recentEvents ?? []).length,
        slots: Object.keys(evidence.coverage).length,
        coverage: Object.fromEntries(Object.entries(evidence.coverage).map(([slot, row]) => [slot, row?.status ?? 'miss'])),
        items: evidence.items.length,
        gaps: evidence.gaps.length,
        tokens: evidence.tokens,
        ...(result.note === undefined ? {} : { note: result.note }),
    };
}
function dayStart(at, offsetDays) {
    const d = new Date(at);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + offsetDays).getTime();
}
function dayKey(at) {
    const d = new Date(at);
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}
function pointerOf(item) {
    return {
        handle: item.hit.handle ?? '',
        kind: item.hit.kind,
        id: item.hit.id,
        at: item.hit.at,
        text: item.full,
    };
}
export function createAutoRecall(deps) {
    const now = deps.now ?? (() => Date.now());
    const store = deps.store ?? createRecallStore();
    const collectRecent = (nowAt, before, skip) => {
        const cap = before === undefined ? undefined : Date.parse(before);
        const from = dayStart(nowAt, -RECALL_WINDOW_DAYS);
        const to = Math.min(dayStart(nowAt, 0) - 1, cap === undefined || Number.isNaN(cap) ? Number.POSITIVE_INFINITY : cap);
        if (to < from)
            return [];
        const rows = deps.lookup({
            scope: 'events',
            since: new Date(from).toISOString(),
            until: new Date(to).toISOString(),
            limit: RECALL_WINDOW_DAYS * 2,
        });
        const latest = new Map();
        for (const row of rows) {
            if (!usableHit(row) || row.at === '' || Number.isNaN(Date.parse(row.at)))
                continue;
            const stamp = Date.parse(row.at);
            if (stamp < from || stamp > to)
                continue;
            if (skip.has(contentKeyOf(row)))
                continue;
            const key = dayKey(row.at);
            const prev = latest.get(key);
            if (prev === undefined || row.at > prev.at)
                latest.set(key, row);
        }
        return [...latest.values()]
            .sort((left, right) => right.at.localeCompare(left.at))
            .slice(0, RECALL_WINDOW_DAYS);
    };
    return async (input) => {
        const nowAt = now();
        try {
            const text = input.text.trim();
            if (text === '' || EMPTY_SOUND.test(text))
                return emptyAutoRecall();
            const objectMode = deps.objectRouter?.() ?? 'on';
            deps.objectHealth?.ensureFresh();
            if (objectMode !== 'off' && deps.objectIndex !== undefined && (deps.objectHealth?.usable() ?? true) && deps.objectIndex.ready()) {
                try {
                    const previous = [...(input.history ?? [])].reverse().find((turn) => turn.role === 'user' && turn.text.trim() !== '' && turn.text.trim() !== text)?.text;
                    const route = routeObject(deps.objectIndex, {
                        text,
                        now: nowAt,
                        ...(previous === undefined ? {} : { prevUserText: previous }),
                    });
                    deps.traceObjectRoute?.(route, {
                        text,
                        ...(previous === undefined ? {} : { prevUserText: previous }),
                        at: nowAt,
                    });
                    if (objectMode === 'on') {
                        const pack = objectPack(route);
                        if (pack !== undefined) {
                            return {
                                evidence: pack,
                                relevant: pack.items.map((item) => item.hit),
                                recentEvents: [],
                                sessionLearn: [],
                            };
                        }
                    }
                }
                catch {
                }
            }
            const time = parseTimeIntent(text, nowAt);
            const dated = time !== undefined && wantsRecordByTime(text);
            const windowUntil = dated && time !== undefined
                ? (input.before !== undefined && input.before < time.until ? input.before : time.until)
                : input.before;
            const learnQuery = sessionLearnQuery(text, input.history ?? []);
            let learnVector;
            if (deps.knowledgeGet !== undefined && deps.ready() && learnQuery.length > 2) {
                try {
                    learnVector = (await deps.vectorize({ query: learnQuery })).vector;
                }
                catch {
                    learnVector = undefined;
                }
            }
            const sessionLearn = createSessionLearn({
                lookup: deps.lookup,
                ...(deps.knowledgeGet === undefined ? {} : { knowledgeGet: deps.knowledgeGet }),
            })({
                query: learnQuery,
                ...(learnVector === undefined ? {} : { vector: learnVector }),
            });
            const state = store.state();
            const muted = new Set(Object.entries(state.usage)
                .filter(([, usage]) => nowAt - usage.at < MUTE_MS)
                .map(([handle]) => handle));
            const { plan, pack: queryPack } = await compileEvidence({ text, ...(windowUntil === undefined ? {} : { before: windowUntil }) }, {
                lookup: deps.lookup,
                vectorize: deps.vectorize,
                ready: deps.ready,
                muted,
                now: nowAt,
                ...(windowUntil === undefined ? {} : { before: windowUntil }),
                story: {
                    ...(deps.chatByKey === undefined ? {} : { chatByKey: deps.chatByKey }),
                    ...(deps.summary === undefined ? {} : { summary: deps.summary }),
                },
                ...(deps.evidenceMax === undefined ? {} : { maxItems: deps.evidenceMax() }),
            });
            const oldest = plan.slots.some((slot) => slot.order === 'oldest');
            const skip = new Set(queryPack.items.map((item) => contentKeyOf(item.raw)));
            const ambient = oldest ? [] : collectRecent(nowAt, windowUntil, skip);
            const pack = appendAmbient(queryPack, plan, ambient, deps.evidenceMax?.());
            const handles = new Set(pack.items.map((item) => item.hit.handle ?? ''));
            const kept = state.pointers.filter((row) => !handles.has(row.handle)).slice(0, KEEP_POINTERS);
            store.save({ pointers: [...pack.items.map(pointerOf), ...kept], usage: state.usage });
            const isFallback = (item) => item.slot === 'bm25' || (item.slots ?? []).includes('bm25');
            const relevant = pack.items
                .filter((item) => item.ambient !== true && !isFallback(item))
                .map((item) => item.hit);
            const recentEvents = pack.items
                .filter((item) => item.ambient === true)
                .map((item) => item.raw);
            return {
                evidence: pack,
                relevant,
                recentEvents,
                sessionLearn,
            };
        }
        catch (error) {
            return emptyAutoRecall(error instanceof Error ? error.message : String(error));
        }
    };
}
