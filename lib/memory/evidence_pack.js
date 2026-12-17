import { planContext } from './context_plan.js';
import { recallBm25, recallExpand, recallLiteral } from './slot_recall.js';
import { contentKeyOf, handleOf, pickFacts, pointerLineOf, usableHit } from './recall_rerank.js';
import { condenseItems, mergeEvidenceTags } from './evidence_condense.js';
import { summaryQuery } from './summary_index.js';
import { roughTokens } from './token_budget.js';
import { DEFAULT_EVIDENCE_MAX } from '../core/evidence_limits.js';
export const EVIDENCE_MAX_ITEM_CHARS = 140;
const EMPTY_PACK = {
    items: [],
    coverage: {},
    gaps: [],
    complete: false,
    chars: 0,
    tokens: 0,
};
export function emptyEvidence() {
    return { ...EMPTY_PACK, coverage: {}, gaps: [] };
}
const SLOT_SPEC = {
    object: { priority: 102, hint: '对象证据只按对象成员回答；不展开无关对象，不补别的。' },
    summary: { priority: 100, hint: '没有带回这个时间窗的日段/会话/原话；不知道就说不知道，不要编造聊过什么。' },
    time: { priority: 98, hint: 'records/events 没有找到这个时间窗内的记录；要查再 lookup。' },
    person: { priority: 96, hint: '没有拿到人物卡；不要凭空描述他是谁。' },
    expand: { priority: 94, hint: '话题的几种常见说法都没有命中；这轮不必硬扯旧事。' },
    knowledge: { priority: 92, hint: '没有找到相关学问/念头；需要时再查。' },
    literal: { priority: 90, hint: '问句里的实词没有在原话里成对出现；不要替他说。' },
    self: { priority: 97, hint: '没有找到人格自己的说法；不知道就说不知道，不要拿检索到的东西冒充自己的。' },
    fact: { priority: 97, hint: '关于他的事实没有命中；不知道就说不知道，不要猜。' },
    place: { priority: 86, hint: '没有找到可引用的地点陈述；不知道就说不知道，不要拿旧地点硬填。' },
    preference: { priority: 84, hint: '没有找到可引用的事实或人物卡结论；不要猜偏好。' },
    quote: { priority: 82, hint: '没有找到原话；不要替他说。' },
    artifact: { priority: 80, hint: '没有找到对应附件/记录；要查再 lookup。' },
    event: { priority: 78, hint: '最近事件没有命中；需要时再查。' },
    query: { priority: 60, hint: '这个词没有找到记录；换个说法可以再查一次，同一件事别来回查。' },
    general: { priority: 40, hint: '没有找到相关旧事；这一轮可以只按当前上下文回答。' },
    bm25: { priority: 30, hint: '字面排名没有带回可引用的原话；按当前上下文回答。' },
};
function priorityOf(slot) {
    return SLOT_SPEC[slot].priority;
}
function claimOf(full, hit) {
    const focused = (hit.focus ?? '').split('\n')[0]?.trim() ?? '';
    if (focused !== '')
        return focused;
    const first = full
        .split('\n')
        .map((line) => line.replace(/^[\s\-*·]+/u, '').trim())
        .find((line) => line !== '');
    return (first ?? full.trim()).slice(0, EVIDENCE_MAX_ITEM_CHARS);
}
function statusOf(hit) {
    if (hit.kind === 'summary' && (hit.children?.length ?? 0) > 0)
        return 'hit';
    return (hit.provenance ?? 'primary') === 'derived' ? 'weak' : 'hit';
}
export function itemOf(slot, hit, full, ambient, inline = false, label) {
    const handle = hit.handle ?? handleOf(hit);
    const pointer = {
        ...hit,
        handle,
        text: inline ? `${handle} ${full}` : pointerLineOf(hit, handle, EVIDENCE_MAX_ITEM_CHARS),
    };
    const raw = { ...hit, handle, text: full };
    return {
        slot,
        status: statusOf(hit),
        hit: pointer,
        raw,
        full,
        claim: claimOf(full, hit),
        ...(inline ? { inline: true } : {}),
        ...(ambient ? { ambient: true } : {}),
        ...(label === undefined ? {} : { label }),
        score: priorityOf(slot),
    };
}
function summaryChildItems(slot, hit, label) {
    const out = [];
    for (const child of hit.children ?? []) {
        if (out.length >= 2)
            break;
        if (child.kind !== 'chat' || typeof child.text !== 'string' || child.text.trim() === '')
            continue;
        out.push(itemOf(slot, {
            kind: 'chat',
            id: child.id,
            sourceScope: hit.sourceScope,
            personId: hit.personId,
            at: child.at ?? hit.at,
            text: child.text,
            provenance: 'primary',
        }, child.text, false, false, label));
    }
    return out;
}
function matchesSlot(item, slot) {
    if (!(item.slots ?? [item.slot]).includes(slot.slot))
        return false;
    if (slot.label === undefined)
        return true;
    return item.label === slot.label || item.labels?.includes(slot.label) === true;
}
function coverageFor(items, slot) {
    const own = items.filter((item) => matchesSlot(item, slot));
    const status = own.length === 0
        ? 'miss'
        : own.some((item) => item.status === 'conflict')
            ? 'conflict'
            : own.some((item) => item.status === 'hit')
                ? 'hit'
                : 'weak';
    return { status, required: slot.required, items: own.length };
}
function mergeCoverage(prior, next) {
    if (prior === undefined)
        return next;
    const status = prior.status === 'conflict' || next.status === 'conflict'
        ? 'conflict'
        : prior.status === 'hit' || next.status === 'hit'
            ? 'hit'
            : prior.status === 'weak' || next.status === 'weak'
                ? 'weak'
                : 'miss';
    return { status, required: prior.required || next.required, items: prior.items + next.items };
}
function evidenceTextOf(item) {
    return item.sessionSummary === undefined ? item.full : `${item.full}\n所属摘要：${item.sessionSummary}`;
}
function cutScore(item) {
    return item.score ?? priorityOf(item.slot);
}
function capItems(items, maxItems) {
    return [...items]
        .sort((left, right) => cutScore(right) - cutScore(left) || priorityOf(right.slot) - priorityOf(left.slot))
        .slice(0, Math.max(1, Math.round(maxItems)));
}
function withSessionSummary(item, summary) {
    if (summary === undefined || item.raw.kind !== 'chat' || item.raw.at.trim() === '')
        return item;
    const text = summary.sessionAt(item.raw.at)?.text ?? summary.sectionAt(item.raw.at)?.text;
    return (text ?? '').trim() === '' ? item : { ...item, sessionSummary: text };
}
function tagsOf(item) {
    return [
        ...(item.label === undefined ? [] : [item.label]),
        ...(item.labels ?? []),
    ];
}
function boostCrossWord(collected) {
    const labels = new Map();
    for (const item of collected) {
        if (item.slot !== 'query')
            continue;
        const key = contentKeyOf(item.raw);
        const set = labels.get(key) ?? new Set();
        for (const label of tagsOf(item))
            set.add(label);
        labels.set(key, set);
    }
    return collected.map((item) => {
        if (item.slot !== 'query')
            return item;
        const set = labels.get(contentKeyOf(item.raw));
        if (set === undefined || set.size < 2)
            return item;
        return { ...item, score: priorityOf('query') + set.size };
    });
}
function assemble(plan, collected, maxItems) {
    const at = new Map();
    const deduped = [];
    for (const item of boostCrossWord(collected).sort((left, right) => priorityOf(right.slot) - priorityOf(left.slot) || cutScore(right) - cutScore(left))) {
        const key = contentKeyOf(item.raw);
        const prior = at.get(key);
        if (prior !== undefined) {
            deduped[prior] = mergeEvidenceTags(deduped[prior], item);
            continue;
        }
        at.set(key, deduped.length);
        deduped.push(item);
    }
    const kept = capItems(deduped, maxItems);
    const citedChatIds = new Set();
    for (const item of kept) {
        const card = item.raw.card;
        if (card === undefined)
            continue;
        if (card.primaryChatId !== '')
            citedChatIds.add(card.primaryChatId);
        for (const id of card.evidenceChatIds)
            if (id !== '')
                citedChatIds.add(id);
    }
    const visible = kept.filter((item) => !(item.raw.kind === 'chat' && citedChatIds.has(item.raw.id)));
    if (visible.length < maxItems) {
        const keys = new Set(visible.map((item) => contentKeyOf(item.raw)));
        for (const item of capItems(deduped, deduped.length)) {
            if (visible.length >= maxItems)
                break;
            if (item.raw.kind === 'chat' && citedChatIds.has(item.raw.id))
                continue;
            const key = contentKeyOf(item.raw);
            if (keys.has(key))
                continue;
            keys.add(key);
            visible.push(item);
        }
    }
    const coverage = {};
    const gaps = [];
    for (const slot of plan.slots) {
        const status = coverageFor(visible, slot);
        coverage[slot.slot] = mergeCoverage(coverage[slot.slot], status);
        if (!slot.required || status.status === 'hit')
            continue;
        gaps.push({
            slot: slot.slot,
            required: true,
            ...(slot.label === undefined ? {} : { label: slot.label }),
            reason: status.status === 'weak' ? '只有摘要/派生证据，缺原话' : status.status === 'conflict' ? '证据互相冲突' : '没有命中',
            hint: SLOT_SPEC[slot.slot].hint,
        });
    }
    if (visible.some((item) => item.slot === 'event' && item.ambient) && coverage.event === undefined) {
        coverage.event = coverageFor(visible, { slot: 'event', query: '', kinds: ['events'], limit: 1, required: false });
    }
    const selfSlot = plan.slots.find((slot) => slot.slot === 'self');
    if (selfSlot !== undefined && selfSlot.gapOnMiss === true && (coverage.self?.status ?? 'miss') !== 'hit') {
        gaps.push({ slot: 'self', required: false, reason: '人格没说过这条', hint: SLOT_SPEC.self.hint });
    }
    const chars = visible.reduce((sum, item) => sum + evidenceTextOf(item).length + 1, 0);
    const tokens = visible.reduce((sum, item) => sum + roughTokens(evidenceTextOf(item)), 0);
    return {
        items: visible,
        coverage,
        gaps,
        complete: plan.slots.some((slot) => slot.required) && gaps.length === 0,
        chars,
        tokens,
    };
}
export function compilePlan(plan, deps) {
    if (plan.slots.length === 0)
        return emptyEvidence();
    const collected = [];
    const handled = new Set();
    const preference = plan.slots.find((one) => one.slot === 'preference');
    const general = plan.slots.find((one) => one.slot === 'general');
    if (preference !== undefined &&
        general !== undefined &&
        preference.query === general.query &&
        preference.retrievalQuery === undefined &&
        general.retrievalQuery === undefined &&
        preference.since === general.since &&
        preference.until === general.until) {
        const pairKinds = [...new Set([...preference.kinds, ...general.kinds])];
        const slotVector = preference.vector ?? general.vector;
        const pairHits = deps.lookup({
            kinds: pairKinds,
            query: preference.query,
            limit: Math.max(preference.limit, general.limit),
            ...(slotVector === undefined ? {} : { vector: slotVector }),
            ...(preference.since === undefined ? {} : { since: preference.since }),
            ...(preference.until === undefined ? {} : { until: preference.until }),
        });
        for (const slot of [preference, general]) {
            const rows = pickFacts(pairHits.filter((hit) => slot.kinds.includes(hit.kind)), {
                query: slot.query, muted: deps.muted, max: slot.limit, maxDerived: 1,
                ...(deps.gate === undefined ? {} : { gate: deps.gate }),
            });
            for (const row of rows) {
                collected.push(itemOf(slot.slot, row.hit, row.full, false, false, slot.label));
                collected.push(...summaryChildItems(slot.slot, row.hit, slot.label));
            }
            handled.add(slot);
        }
    }
    for (const slot of plan.slots) {
        if (handled.has(slot))
            continue;
        if (slot.slot === 'expand' || slot.slot === 'literal' || slot.slot === 'bm25') {
            handled.add(slot);
            const hits = slot.slot === 'expand'
                ? recallExpand(deps, slot, slot.vector)
                : slot.slot === 'literal' ? recallLiteral(deps, slot, slot.vector) : recallBm25(deps, slot, slot.vector);
            for (const hit of hits)
                collected.push(itemOf(slot.slot, hit, hit.text, false, false, slot.label));
            continue;
        }
        const request = {
            kinds: slot.kinds,
            query: slot.retrievalQuery ?? slot.query,
            limit: slot.limit,
            ...(slot.order === undefined ? {} : { order: slot.order }),
            ...(slot.vector === undefined ? {} : { vector: slot.vector }),
            ...(slot.since === undefined ? {} : { since: slot.since }),
            ...(slot.until === undefined ? {} : { until: slot.until }),
            ...(slot.selfFacts === undefined ? {} : { selfFacts: slot.selfFacts }),
            ...(slot.onFiles === undefined ? {} : { onFiles: slot.onFiles }),
        };
        const hits = deps.lookup(request);
        const rows = pickFacts(hits, {
            query: slot.slot === 'summary' ? summaryQuery(slot.query) : slot.retrievalQuery === '' ? '' : slot.query,
            muted: deps.muted,
            max: slot.limit,
            maxDerived: slot.slot === 'summary' ? slot.limit : 1,
            ...(deps.gate === undefined ? {} : { gate: deps.gate }),
        });
        for (const row of rows) {
            const inline = slot.slot === 'summary';
            collected.push(itemOf(slot.slot, row.hit, row.full, false, inline, slot.label));
            if (!inline)
                collected.push(...summaryChildItems(slot.slot, row.hit, slot.label));
        }
    }
    const items = condenseItems(collected, deps.story ?? {});
    const enriched = items.map((item) => withSessionSummary(item, deps.story?.summary));
    return assemble(plan, enriched, deps.maxItems ?? DEFAULT_EVIDENCE_MAX);
}
export async function compileEvidence(input, deps) {
    const text = input.text.trim();
    const plan = planContext({ text, now: deps.now, ...(input.before === undefined ? {} : { before: input.before }) });
    if (text === '' || plan.slots.length === 0) {
        return { plan, pack: emptyEvidence() };
    }
    const vectorQuery = plan.slots[0]?.retrievalQuery ?? plan.slots[0]?.query ?? text;
    const vector = deps.ready() && vectorQuery.length > 2
        ? (await deps.vectorize({ query: vectorQuery })).vector
        : undefined;
    const slots = vector === undefined
        ? plan.slots
        : plan.slots.map((slot) => (slot.vector === undefined ? { ...slot, vector } : slot));
    return { plan, pack: compilePlan({ ...plan, slots }, deps) };
}
export function appendAmbient(pack, plan, ambient, maxItems) {
    const items = [...pack.items];
    for (const hit of ambient) {
        if (!usableHit(hit))
            continue;
        items.push(itemOf('event', hit, hit.text, true));
    }
    return assemble(plan, items, maxItems ?? DEFAULT_EVIDENCE_MAX);
}
