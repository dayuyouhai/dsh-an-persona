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
import { DEFAULT_EVIDENCE_MAX, resolveLookupMax } from '../core/evidence_limits.js';
import { emptyEvidence, itemOf } from '../memory/evidence_pack.js';
import { planLookupQueries } from '../memory/lookup_plan.js';
import { contentKeyOf } from '../memory/recall_rerank.js';
import { sessionStartOf } from './history.js';
import { SESSION_GAP_MS } from '../memory/session_summary.js';
import { runDirectSearch, runToolStep } from './pipeline_steps.js';
function withExact(pack, exact) {
    if (exact.length === 0)
        return pack;
    const items = [...exact, ...pack.items];
    return {
        ...pack,
        items,
        chars: items.reduce((sum, item) => sum + item.full.length + 1, 0),
    };
}
export async function runLookupLoop(input) {
    const { deps, text, trigger, fsm, scene, now, hooks, attachments, evidence } = input;
    const inner = input.inner === true;
    let lookupPack = emptyEvidence();
    let lastSearch;
    let webPack;
    const exact = [];
    const exactKeys = new Set();
    const seen = new Set();
    const queriesSoFar = [];
    const turnNotes = [];
    const picked = [];
    const pickedIds = new Set();
    const leadingMessages = [];
    let parsed = undefined;
    let bareWord = false;
    let historyTurns = 0;
    const todos = deps.todos?.() ?? [];
    const todoBlock = buildTodoBlock(todos);
    const canSearch = deps.search !== undefined && input.trigger === 'message' && input.triage !== true;
    if (canSearch) {
        const direct = await runDirectSearch({ text, port: deps.search });
        lastSearch = direct?.lastSearch;
        webPack = direct?.webPack;
        if (direct?.note !== undefined)
            turnNotes.push(direct.note);
    }
    const capabilities = [
        ...capabilityLines({
            lookup: deps.lookup !== undefined,
            todo: deps.draftTodos !== undefined,
            learn: deps.learn !== undefined,
            web: canSearch,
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
                ...(input.lifeInScene || deps.lifeState === undefined ? {} : { lifeState: deps.lifeState() }),
                ...(deps.receipt === undefined ? {} : { receipt: deps.receipt() }),
                scene,
                ...(evidence === undefined ? {} : { evidence }),
                ...(input.ownWords === undefined ? {} : { ownWords: input.ownWords }),
                ...(input.carried === undefined ? {} : { carried: input.carried }),
                ...(input.dayDigest === undefined ? {} : { dayDigest: input.dayDigest }),
                ...(input.sessionLearn === undefined ? {} : { sessionLearn: input.sessionLearn }),
                ...(deps.todayTimeline === undefined ? {} : { todayTimeline: deps.todayTimeline(sessionStartOf(history, SESSION_GAP_MS)) }),
                ...(lookupPack.items.length === 0 && lookupPack.gaps.length === 0 ? {} : { lookupPack }),
                ...(webPack === undefined ? {} : { webPack }),
                search: canSearch,
                turnNotes,
                history,
                ...(lastUserAt === undefined ? {} : { lastUserAt }),
                now: now(),
            };
            const raw = onMessage !== undefined && deps.reasoner.inferStream !== undefined
                ? await deps.reasoner.inferStream(discloseReasonInput(reasonInput, deps.scope ?? OWNER_SCOPE), onMessage)
                : await deps.reasoner.infer(discloseReasonInput(reasonInput, deps.scope ?? OWNER_SCOPE));
            parsed = parseAction(raw, now());
            bareWord = parsed.ok && /^(?:silent|speak|lookup|search|call|true|false|null|undefined|nan)\s*$/iu.test(text);
            const kind = parsed.ok ? parsed.parsed.kind : undefined;
            if (!parsed.ok || (kind !== 'lookup' && kind !== 'call' && kind !== 'search'))
                break;
            for (const message of parsed.parsed.messages)
                pushLeadIn(leadingMessages, message);
            if (kind !== 'lookup') {
                const step = await runToolStep({
                    kind,
                    ...(parsed.parsed.search === undefined ? {} : { search: parsed.parsed.search }),
                    ...(parsed.parsed.call === undefined ? {} : { call: parsed.parsed.call }),
                    seen,
                    rounds,
                    calls,
                    stopPushed,
                    hardCeil,
                    runAction: deps.runAction,
                    scope: deps.scope,
                    turnId: input.turnId,
                    now: now(),
                    ...(canSearch && deps.search !== undefined ? { port: deps.search } : {}),
                });
                turnNotes.push(...step.notes);
                rounds = step.rounds;
                calls = step.calls;
                stopPushed = step.stopPushed;
                if (step.action !== undefined)
                    actions.push(step.action);
                if (step.lastSearch !== undefined)
                    lastSearch = step.lastSearch;
                if (step.webPack !== undefined)
                    webPack = step.webPack;
                if (step.stop)
                    break;
                continue;
            }
            const intent = parsed.parsed.lookup;
            if (intent === undefined)
                break;
            const ids = intent.ids ?? [];
            const queries = intent.queries ?? [];
            if (ids.length === 0 && queries.length === 0) {
                turnNotes.push('（这次 lookup 没写要查什么：把词写进 queries，或按编号写 ids。）');
                break;
            }
            const sinceKey = intent.since ?? '';
            const untilKey = intent.until ?? '';
            const orderKey = intent.order ?? '';
            const newQueries = queries.filter((spec) => !seen.has(`q|${spec.scope ?? 'all'}|${spec.query}|${sinceKey}|${untilKey}|${orderKey}`));
            let stop = '';
            if (ids.length > 0 && seen.has(`ids|${ids.join(',')}`))
                stop = 'duplicate';
            else if (ids.length === 0 && queries.length > 0 && newQueries.length === 0)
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
            rounds += 1;
            if (ids.length > 0) {
                seen.add(`ids|${ids.join(',')}`);
                rounds = Math.max(rounds, 1);
                scopes.add('ids');
                if (deps.lookup === undefined) {
                    turnNotes.push('（没有可用的查询通道）');
                    break;
                }
                const rows = await deps.lookup({ ids });
                for (const hit of rows) {
                    const key = contentKeyOf(hit);
                    if (exactKeys.has(key))
                        continue;
                    exactKeys.add(key);
                    exact.push(itemOf('query', hit, hit.text, false, true));
                }
                lookupPack = withExact(lookupPack, exact);
                hits = lookupPack.items.length;
                if (rows.length === 0) {
                    emptyCount += 1;
                    emptyStreak += 1;
                    turnNotes.push(`【我查的第 ${rounds} 次 · 展开 · ${ids.join(' ')} · 搜到 0 条】`);
                    turnNotes.push('（这个范围里没有记录）');
                }
                else {
                    emptyStreak = 0;
                    turnNotes.push(`【我查的第 ${rounds} 次 · 展开 · ${ids.join(' ')} · 搜到 ${rows.length} 条】`);
                }
                continue;
            }
            if (queries.length === 1 && queries[0]?.scope === 'capability') {
                const word = queries[0].query;
                const key = `cap|${word}`;
                if (seen.has(key)) {
                    if (stopPushed < 2) {
                        stopPushed += 1;
                        turnNotes.push(stopPushed === 1 ? STOP_HINTS.duplicate : STOP_HINTS.ceilingFinal);
                        continue;
                    }
                    break;
                }
                seen.add(key);
                scopes.add('capability');
                if (deps.lookup === undefined) {
                    turnNotes.push('（没有可用的查询通道）');
                    break;
                }
                const rows = await deps.lookup({ query: word, scope: 'capability' });
                hits += rows.length;
                turnNotes.push(`【我查的第 ${rounds} 次 · capability · ${word} · 搜到 ${rows.length} 条】`);
                if (rows.length === 0) {
                    emptyCount += 1;
                    emptyStreak += 1;
                    turnNotes.push('（这个范围里没有记录）');
                }
                else {
                    emptyStreak = 0;
                    for (const row of rows)
                        turnNotes.push(row.text);
                }
                continue;
            }
            if (deps.lookupPack === undefined) {
                turnNotes.push('（这条线没有整包检索通道）');
                break;
            }
            for (const spec of newQueries) {
                seen.add(`q|${spec.scope ?? 'all'}|${spec.query}|${sinceKey}|${untilKey}|${orderKey}`);
                if (!queriesSoFar.some((old) => old.query === spec.query && old.scope === spec.scope))
                    queriesSoFar.push(spec);
                scopes.add(spec.scope ?? 'all');
            }
            let fileHits = [];
            const plan = planLookupQueries({
                queries: queriesSoFar,
                ...(intent.since === undefined ? {} : { since: intent.since }),
                ...(intent.until === undefined ? {} : { until: intent.until }),
                ...(intent.order === undefined ? {} : { order: intent.order }),
                now: now(),
                ...(turnAt === undefined ? {} : { before: turnAt }),
                text,
                lookupMax: deps.lookupMax?.() ?? resolveLookupMax(DEFAULT_EVIDENCE_MAX),
                ...(deps.pickupFiles === undefined
                    ? {}
                    : { onFiles: (found) => { fileHits = found; } }),
            });
            const compiled = await deps.lookupPack(plan);
            lookupPack = withExact(compiled, exact);
            hits = lookupPack.items.length;
            const got = compiled.items.length;
            if (got === 0) {
                emptyCount += 1;
                emptyStreak += 1;
            }
            else {
                emptyStreak = 0;
            }
            if (got > 0 && lookupPack.items.some((item) => item.raw.kind === 'summary' && item.raw.coverage === 'full')) {
                satisfied = true;
                turnNotes.push('（这一段已经给全：日段、会话和原话都在上面，直接用。）');
            }
            if (plan.slots.some((slot) => slot.kinds.length === 1 && slot.kinds[0] === 'summary') &&
                !lookupPack.items.some((item) => item.raw.kind === 'summary')) {
                missed = true;
                turnNotes.push('（这个时间窗没有记录；直接说没找到，不要换词再查。）');
            }
            const words = plan.slots.map((slot) => slot.label ?? '这一段');
            turnNotes.push(`【我查的第 ${rounds} 次 · ${plan.slots.length} 个词 · 共 ${lookupPack.items.length} 条】`);
            if (plan.slots.length > 1) {
                for (const slot of plan.slots) {
                    const count = lookupPack.items.filter((item) => item.label === slot.label || item.labels?.includes(slot.label ?? '') === true).length;
                    turnNotes.push(`· ${slot.label ?? '这一段'}：${count} 条`);
                }
            }
            else if (words.length === 1) {
                turnNotes.push(`· ${words[0]}：${got} 条`);
            }
            if (got === 0)
                turnNotes.push('（这个范围里没有记录）');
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
        if (parsed?.ok === true && (parsed.parsed.kind === 'lookup' || parsed.parsed.kind === 'call' || parsed.parsed.kind === 'search')) {
            leadingMessages.length = 0;
        }
    }
    catch (error) {
        return {
            parsed, leadingMessages, bareWord, historyTurns, todos,
            lookup: { rounds, hits, empty: emptyCount, scopes: [...scopes] },
            lookupPack,
            lookupHandles: lookupPack.items.map((item) => item.hit.handle ?? '').filter((handle) => handle !== ''),
            actions,
            delivered,
            error: error instanceof Error ? error.message : String(error),
        };
    }
    return {
        parsed, leadingMessages, bareWord, historyTurns, todos,
        lookup: { rounds, hits, empty: emptyCount, scopes: [...scopes] },
        lookupPack,
        ...(lastSearch === undefined ? {} : { lastSearch }),
        ...(webPack === undefined ? {} : { webPack }),
        lookupHandles: lookupPack.items.map((item) => item.hit.handle ?? '').filter((handle) => handle !== ''),
        actions,
        delivered,
    };
}
