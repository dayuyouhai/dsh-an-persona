import { parseAction } from '../llm/action_parser.js';
import { MAX_ATTACHMENTS } from '../core/attachment.js';
import { OWNER_SCOPE } from '../core/scope.js';
import { buildTodoBlock } from '../memory/people_todo.js';
import { capabilityLines } from '../llm/capabilities.js';
import { capabilityHints } from '../core/capability_table.js';
import { DEFAULT_LOOKUP_ROUNDS, STOP_HINTS } from './pipeline_types.js';
import { clampSearchRounds, DEFAULT_SEARCH_ROUNDS } from '../core/search_rounds.js';
import { discloseReasonInput } from './disclosure.js';
import { pushLeadIn } from './lead_in.js';
import { planNeedles, planQuery } from '../memory/query_plan.js';
import { parseTimeIntent, wantsRecordByTime, wantsTalkByTime } from '../memory/time_intent.js';
import { summaryQuery } from '../memory/summary_index.js';
import { sessionStartOf } from './history.js';
import { SESSION_GAP_MS } from '../memory/session_summary.js';
function searchWords(query, text) {
    const trimmed = query.trim();
    if (trimmed === '')
        return '';
    const flat = (value) => value.replace(/[\s\p{P}\p{S}]/gu, '');
    if (flat(trimmed) !== flat(text.trim()))
        return trimmed;
    return planNeedles(planQuery(trimmed)).join(' ').trim();
}
const LOOKUP_TOKEN_BUDGET = 6000;
function boundUntilOf(wanted, turnAt) {
    if (turnAt === undefined)
        return wanted;
    const at = Date.parse(turnAt);
    if (Number.isNaN(at))
        return wanted;
    const bound = new Date(at - 1).toISOString();
    if (wanted === undefined || wanted === '')
        return bound;
    return wanted < bound ? wanted : bound;
}
export async function runLookupLoop(input) {
    const { deps, text, trigger, fsm, scene, now, hooks, attachments, evidence } = input;
    const inner = input.inner === true;
    const looked = [];
    const lookedKeys = new Set();
    const turnNotes = [];
    const picked = [];
    const pickedIds = new Set();
    const leadingMessages = [];
    let parsed = undefined;
    let bareWord = false;
    let historyTurns = 0;
    const todos = deps.todos?.() ?? [];
    const todoBlock = buildTodoBlock(todos);
    const capabilities = [
        ...capabilityLines({
            lookup: deps.lookup !== undefined,
            todo: deps.draftTodos !== undefined,
            learn: deps.learn !== undefined,
            actions: deps.actions?.() ?? [],
        }),
        ...capabilityHints(text),
    ];
    const delivered = [];
    const actions = [];
    let rounds = 0;
    let calls = 0;
    let hits = 0;
    let emptyCount = 0;
    const scopes = new Set();
    try {
        const rawHistory = deps.history?.() ?? [];
        const turnAt = rawHistory.length === 0 ? undefined : rawHistory[rawHistory.length - 1]?.at;
        const lastUserAt = deps.lastUserAt?.(turnAt);
        const history = rawHistory.filter((turn, index, all) => !(index === all.length - 1 && turn.role === 'user' && turn.text.trim() === text));
        historyTurns = history.length;
        const forward = hooks?.onMessage;
        const onMessage = forward === undefined
            ? undefined
            : (message, index) => {
                delivered.push(message);
                forward(message, index);
            };
        let stopPushed = 0;
        const seen = new Set();
        let emptyStreak = 0;
        let satisfied = false;
        let missed = false;
        const hardCeil = Math.max(8, (deps.lookupRounds?.() ?? DEFAULT_LOOKUP_ROUNDS) * 3);
        const lookupCeil = clampSearchRounds(deps.lookupCeil?.() ?? DEFAULT_SEARCH_ROUNDS);
        for (;;) {
            const baseAttachments = attachments ?? [];
            const roundAttachments = baseAttachments.length === 0 && picked.length === 0
                ? undefined
                : [...baseAttachments, ...picked].slice(0, MAX_ATTACHMENTS);
            const reasonInput = {
                text,
                state: fsm,
                trigger,
                ...(deps.scope === undefined ? {} : { scope: deps.scope }),
                ...(input.from === undefined ? {} : { from: input.from }),
                turnId: input.turnId,
                ...(roundAttachments === undefined ? {} : { attachments: roundAttachments }),
                ...(inner ? { inner: true } : {}),
                ...(input.triage === true ? { triage: true } : {}),
                ...(input.momentSources === undefined ? {} : { momentSources: input.momentSources }),
                brief: deps.brief(inner),
                personNote: deps.personNote?.(text) ?? [],
                ...(deps.constitution === undefined ? {} : { constitution: deps.constitution() }),
                todoBlock,
                capabilities,
                ...(deps.selfStats === undefined ? {} : { stats: deps.selfStats() }),
                ...(deps.lifeToday === undefined ? {} : { lifeToday: deps.lifeToday() }),
                ...(deps.lifeState === undefined ? {} : { lifeState: deps.lifeState() }),
                ...(deps.receipt === undefined ? {} : { receipt: deps.receipt() }),
                scene,
                ...(evidence === undefined ? {} : { evidence }),
                ...(input.ownWords === undefined ? {} : { ownWords: input.ownWords }),
                ...(input.sessionSummary === undefined ? {} : { sessionSummary: input.sessionSummary }),
                ...(input.dayDigest === undefined ? {} : { dayDigest: input.dayDigest }),
                ...(input.sessionLearn === undefined ? {} : { sessionLearn: input.sessionLearn }),
                ...(deps.todayTimeline === undefined ? {} : { todayTimeline: deps.todayTimeline(sessionStartOf(history, SESSION_GAP_MS)) }),
                memories: looked,
                turnNotes,
                history,
                ...(lastUserAt === undefined ? {} : { lastUserAt }),
                now: now(),
            };
            const raw = onMessage !== undefined && deps.reasoner.inferStream !== undefined
                ? await deps.reasoner.inferStream(discloseReasonInput(reasonInput, deps.scope ?? OWNER_SCOPE), onMessage)
                : await deps.reasoner.infer(discloseReasonInput(reasonInput, deps.scope ?? OWNER_SCOPE));
            parsed = parseAction(raw, now());
            bareWord = parsed.ok && /^(?:silent|speak|lookup|call|true|false|null|undefined|nan)\s*$/iu.test(text);
            const kind = parsed.ok ? parsed.parsed.kind : undefined;
            if (!parsed.ok || (kind !== 'lookup' && kind !== 'call'))
                break;
            for (const message of parsed.parsed.messages)
                pushLeadIn(leadingMessages, message);
            if (kind === 'call') {
                const call = parsed.parsed.call;
                if (call === undefined)
                    break;
                let key;
                try {
                    key = `call|${call.name}|${JSON.stringify(call.args ?? {})}`;
                }
                catch {
                    key = `call|${call.name}|{}`;
                }
                if (key.length > 400)
                    key = key.slice(0, 400);
                let stop = '';
                if (seen.has(key))
                    stop = 'duplicate';
                else if (rounds + calls >= hardCeil)
                    stop = 'ceiling';
                if (stop !== '') {
                    if (stopPushed < 2) {
                        stopPushed += 1;
                        turnNotes.push(stopPushed === 1 ? STOP_HINTS[stop] : STOP_HINTS.ceilingFinal);
                        continue;
                    }
                    break;
                }
                seen.add(key);
                calls += 1;
                if (deps.runAction === undefined) {
                    const line = '（没有可用的动作执行器）';
                    turnNotes.push(line);
                    actions.push({ name: call.name, ok: false, line });
                    break;
                }
                turnNotes.push(`【我调的第 ${calls} 次 · ${call.name}】`);
                const result = await deps.runAction(call.name, call.args ?? {}, {
                    scope: deps.scope ?? OWNER_SCOPE,
                    turnId: input.turnId,
                    now: now(),
                });
                turnNotes.push(result.line);
                actions.push({ name: call.name, ok: result.ok, line: result.line });
                continue;
            }
            const intent = parsed.parsed.lookup;
            if (intent === undefined)
                break;
            const rawQuery = intent.query ?? '';
            const plainQuery = searchWords(rawQuery, text);
            const parsedTime = parseTimeIntent(rawQuery, now());
            const timeline = (intent.ids === undefined || intent.ids.length === 0)
                && (intent.scope === undefined || intent.scope === 'all')
                && ((parsedTime !== undefined && (wantsTalkByTime(rawQuery) || summaryQuery(rawQuery) === ''))
                    || (parsedTime?.date !== undefined &&
                        !wantsRecordByTime(rawQuery) &&
                        summaryQuery(rawQuery) !== '' &&
                        !/(?:下雨|下雪|天气|台风|降温|升温|在哪|哪里|位置|在哪儿)/u.test(rawQuery))
                    || (parsedTime === undefined && wantsTalkByTime(rawQuery) && /上次|上回|之前|以前|那次|那天|最近/u.test(rawQuery)));
            const lookupQuery = timeline ? summaryQuery(plainQuery) : plainQuery;
            const routeScope = timeline ? 'summary' : intent.scope;
            const defaultSince = timeline && parsedTime === undefined
                ? new Date(now() - 30 * 24 * 60 * 60 * 1000).toISOString()
                : undefined;
            const wantedSince = intent.since?.trim() || parsedTime?.since || defaultSince;
            const boundUntil = boundUntilOf(intent.until?.trim() || parsedTime?.until, turnAt);
            const key = `${routeScope ?? 'all'}|${lookupQuery}|${(intent.ids ?? []).join(',')}|${intent.order ?? ''}|${wantedSince ?? ''}|${boundUntil ?? ''}`;
            let stop = '';
            if (seen.has(key))
                stop = 'duplicate';
            else if (satisfied)
                stop = 'satisfied';
            else if (missed)
                stop = 'miss';
            else if (emptyStreak >= 2)
                stop = 'empty';
            else if (rounds >= lookupCeil)
                stop = 'ceiling';
            if (stop !== '') {
                if (stopPushed < 2) {
                    stopPushed += 1;
                    turnNotes.push(stopPushed === 1 ? STOP_HINTS[stop] : STOP_HINTS.ceilingFinal);
                    continue;
                }
                break;
            }
            seen.add(key);
            rounds += 1;
            if (deps.lookup === undefined) {
                turnNotes.push('（没有可用的查询通道）');
                break;
            }
            const label = intent.ids !== undefined && intent.ids.length > 0
                ? `展开 ${intent.ids.join(' ')}`
                : lookupQuery !== ''
                    ? lookupQuery
                    : timeline ? '这一段' : intent.order === 'oldest' ? '最早的事' : '最近的事';
            let fileHits = [];
            const request = {
                ...intent,
                ...(routeScope === undefined ? {} : { scope: routeScope }),
                ...(timeline ? { kinds: ['summary'] } : {}),
                query: lookupQuery,
                ...(wantedSince === undefined ? {} : { since: wantedSince }),
                ...(boundUntil === undefined ? {} : { until: boundUntil }),
                tokenBudget: LOOKUP_TOKEN_BUDGET,
                ...(intent.scope === 'file' && deps.pickupFiles !== undefined
                    ? { onFiles: (found) => { fileHits = found; } }
                    : {}),
            };
            const rows = await deps.lookup(request);
            scopes.add(routeScope ?? 'all');
            hits += rows.length;
            const packet = rows.find((hit) => hit.kind === 'summary');
            if (packet?.coverage === 'full')
                satisfied = true;
            if (packet?.coverage === 'partial')
                satisfied = false;
            if ((timeline || intent.scope === 'summary') && rows.length === 0)
                missed = true;
            if (rows.length > 0 && packet?.coverage === 'full') {
                turnNotes.push('（这一段已经给全：日段、会话和原话都在上面，直接用。）');
            }
            if (missed)
                turnNotes.push('（这个时间窗没有记录；直接说没找到，不要换词再查。）');
            turnNotes.push(`【我查的第 ${rounds} 次 · ${routeScope ?? intent.scope} · ${label} · 搜到 ${rows.length} 条】`);
            if (rows.length === 0) {
                emptyCount += 1;
                emptyStreak += 1;
                turnNotes.push('（这个范围里没有记录）');
            }
            else {
                emptyStreak = 0;
                for (const hit of rows) {
                    const key = hit.id !== '' ? `${hit.kind}:${hit.id}` : `${hit.kind}:${hit.text.trim()}`;
                    if (lookedKeys.has(key))
                        continue;
                    lookedKeys.add(key);
                    looked.push(hit);
                }
            }
            if (deps.pickupFiles !== undefined && fileHits.length > 0) {
                const room = MAX_ATTACHMENTS - baseAttachments.length - picked.length;
                if (room > 0) {
                    const fresh = [];
                    for (const row of fileHits) {
                        if (pickedIds.has(row.id))
                            continue;
                        pickedIds.add(row.id);
                        fresh.push(row);
                        if (fresh.length >= Math.min(room, 2))
                            break;
                    }
                    if (fresh.length > 0) {
                        try {
                            const fetched = await deps.pickupFiles(fresh);
                            if (fetched.length > 0) {
                                picked.push(...fetched.slice(0, room));
                                turnNotes.push('（已经按 id 取回原附件，本轮附件里能看到；看不清就再查。）');
                            }
                        }
                        catch {
                        }
                    }
                }
            }
        }
        if (parsed?.ok === true && (parsed.parsed.kind === 'lookup' || parsed.parsed.kind === 'call')) {
            leadingMessages.length = 0;
        }
    }
    catch (error) {
        return {
            parsed, leadingMessages, bareWord, historyTurns, todos,
            lookup: { rounds, hits, empty: emptyCount, scopes: [...scopes] },
            looked,
            actions,
            delivered,
            error: error instanceof Error ? error.message : String(error),
        };
    }
    return {
        parsed, leadingMessages, bareWord, historyTurns, todos,
        lookup: { rounds, hits, empty: emptyCount, scopes: [...scopes] },
        looked,
        actions,
        delivered,
    };
}
