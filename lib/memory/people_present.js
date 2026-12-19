import { activeImpressions, isOpenPending, judgmentImpressions } from './people_belief.js';
import { factsFromCard, factDisplayText } from './people_facts.js';
import { pronounOf } from '../core/gender.js';
import { bigramSetOf } from './grams.js';
function dayLabel(at) {
    const date = new Date(at);
    if (Number.isNaN(date.getTime()))
        return '';
    return `${date.getMonth() + 1} 月 ${date.getDate()} 日`;
}
export function currentTermsOf(card, input = {}) {
    const active = card.terms.filter((item) => item.side === 'owner' && item.supersededBy === undefined && item.text !== '');
    const byText = (text) => active.find((item) => item.text === text);
    const preferred = (input.preferred ?? '').trim();
    const heard = (input.heard ?? '').trim();
    const preferredOk = preferred !== '' && (byText(preferred) !== undefined || !card.terms.some((item) => item.text === preferred));
    const heardOk = heard !== '' && byText(heard) !== undefined;
    const newest = [...active].sort((a, b) => b.lastAt.localeCompare(a.lastAt))[0];
    const recent = newest === undefined ? undefined : newest.text;
    const current = preferredOk ? preferred : heardOk ? heard : recent;
    const selfCurrent = (Array.isArray(card.selfTerms) ? card.selfTerms : [])
        .filter((item) => item.side === 'self' && item.supersededBy === undefined && item.text !== '')
        .sort((a, b) => b.lastAt.localeCompare(a.lastAt) || b.hits - a.hits)[0]?.text;
    const selfRef = (Array.isArray(card.selfRefs) ? card.selfRefs : [])
        .filter((item) => item.side === 'selfref' && item.supersededBy === undefined && item.text !== '')
        .sort((a, b) => b.lastAt.localeCompare(a.lastAt) || b.hits - a.hits)[0]?.text;
    return {
        ...(current === undefined ? {} : { current }),
        ...(selfCurrent === undefined ? {} : { selfCurrent }),
        ...(selfRef === undefined ? {} : { selfRef }),
    };
}
function recentlyDropped(at, now = Date.now()) {
    const ms = new Date(at).getTime();
    return !Number.isNaN(ms) && now - ms < 3 * 86400000;
}
function percentOf(value) {
    return `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%`;
}
function joinedText(items) {
    return items.map((item) => item.text.trim()).filter((text) => text !== '').join('；');
}
const FOCUS_STOP = new Set([...'我你他她它们的了是在有和就都也这那什么']);
function focusHits(text, focus) {
    let hit = 0;
    for (const gram of bigramSetOf(text))
        if (focus.grams.has(gram))
            hit += 1;
    const left = new Set([...text].filter((char) => /\p{Script=Han}/u.test(char) && !FOCUS_STOP.has(char)));
    let sharedChars = 0;
    for (const char of left)
        if (focus.chars.has(char))
            sharedChars += 1;
    return hit + (sharedChars >= 2 ? 1 : 0);
}
function factsForFocus(list, focus, limit) {
    const trimmed = focus.trim();
    if (trimmed === '')
        return list.slice(0, limit);
    const target = {
        grams: bigramSetOf(trimmed),
        chars: new Set([...trimmed].filter((char) => /\p{Script=Han}/u.test(char))),
    };
    return list
        .map((item, index) => ({ item, index, score: focusHits(factDisplayText(item), target) }))
        .sort((left, right) => right.score - left.score || left.index - right.index)
        .slice(0, limit)
        .map((entry) => entry.item);
}
function quotedText(item, ta) {
    const quote = item.quotes?.[item.quotes.length - 1]?.quote ?? '';
    return quote === '' ? item.text : `${item.text}（${ta}说「${quote.slice(0, 20)}」）`;
}
export function describePersonParts(card, options = {}) {
    const name = card.name !== '' ? card.name : (options.displayName ?? '').trim();
    const ta = pronounOf(card.gender);
    const subject = `${ta}是`;
    const head = name === '' && card.role === ''
        ? `${ta}还没说自己是谁`
        : name === ''
            ? `${subject}我的${card.role}`
            : card.role === '' || card.role === name
                ? `${subject}「${name}」`
                : `${subject}「${name}」，我的${card.role}`;
    const identity = [`${head}。`];
    const current = (options.current ?? '').trim();
    const selfCurrent = (options.selfCurrent ?? '').trim();
    const selfRef = (options.selfRef ?? '').trim();
    const calls = [];
    if (current !== '')
        calls.push(`我叫${ta}「${current}」`);
    if (selfCurrent !== '')
        calls.push(`${ta}叫我「${selfCurrent}」`);
    if (selfRef !== '')
        calls.push(`我自称「${selfRef}」`);
    if (calls.length > 0) {
        let line = `${calls.join('；')}。`;
        if (current !== '') {
            const others = [name, card.role, '你']
                .filter((text) => text !== '' && text !== current)
                .filter((text, index, arr) => arr.indexOf(text) === index)
                .map((text) => `「${text}」`);
            line += `开口第一句就带上；叫${ta}只用「${current}」`;
            line += others.length === 0 ? '。' : `，其余${others.join('')}都不算称呼。`;
        }
        if (selfRef !== '')
            line += `提到自己时用「${selfRef}」。`;
        identity.push(line);
    }
    const volatile = [];
    if (card.relation.stage !== '陌生') {
        identity.push(options.speaking === true ? `我跟${ta}的关系：${card.relation.stage}。` : `跟${ta}的关系：${card.relation.stage}。`);
    }
    const active = activeImpressions(card.impressions);
    const judged = judgmentImpressions(card.impressions);
    const hasCardData = card.firstSeen !== '' || card.lastAt !== '' || card.eventCount > 0 || card.relation.stage !== '陌生' ||
        judged.length > 0 || card.arc.length > 0 || factsFromCard(card).length > 0;
    if (hasCardData) {
        const span = [];
        const first = card.firstSeen === '' ? '' : dayLabel(card.firstSeen);
        const last = card.lastAt === '' ? '' : dayLabel(card.lastAt);
        if (first !== '')
            span.push(`从 ${first}认识`);
        if (card.eventCount > 0)
            span.push(`一起经过 ${card.eventCount} 个瞬间`);
        if (last !== '')
            span.push(`最近一次 ${last}`);
        if (span.length > 0)
            volatile.push(`${span.join('，').replace('，最近一次', '；最近一次')}。`);
        volatile.push(`我跟${ta}的关系：熟悉度 ${percentOf(card.relation.familiarity)}，亲近 ${percentOf(card.relation.closeness)}，` +
            `信任 ${percentOf(card.relation.trust)}，张力 ${percentOf(card.relation.tension)}。`);
        const dislikes = judged.filter((item) => item.kind === 'dislike').slice(0, 6);
        if (dislikes.length > 0)
            volatile.push(`${ta}不喜欢的事：${joinedText(dislikes.map((item) => ({ text: quotedText(item, ta) })))}。`);
        const facts = factsForFocus(factsFromCard(card), options.focus ?? '', 8);
        if (facts.length > 0)
            volatile.push(`关于${ta}的事实：${joinedText(facts.map((item) => ({ text: factDisplayText(item) })))}。`);
        const judgments = judged.filter((item) => item.kind !== 'dislike').slice(0, 12);
        if (judgments.length > 0)
            volatile.push(`我对${ta}的判断：${joinedText(judgments)}。`);
        if (card.arc.length > 0)
            volatile.push(`一起经过的瞬间：${card.arc.map((text) => text.trim()).filter((text) => text !== '').join('；')}。`);
    }
    const dropped = card.terms
        .filter((item) => item.supersededAt !== undefined && recentlyDropped(item.supersededAt))
        .map((item) => `「${item.text}」`)
        .slice(0, 3);
    if (dropped.length > 0)
        volatile.push(`我不再叫${ta}${dropped.join('、')}了。`);
    const droppedSelf = (Array.isArray(card.selfTerms) ? card.selfTerms : [])
        .filter((item) => item.supersededAt !== undefined && recentlyDropped(item.supersededAt))
        .map((item) => `「${item.text}」`)
        .slice(0, 3);
    if (droppedSelf.length > 0)
        volatile.push(`${ta}不再叫我${droppedSelf.join('、')}了。`);
    const droppedSelfRef = (Array.isArray(card.selfRefs) ? card.selfRefs : [])
        .filter((item) => item.supersededAt !== undefined && recentlyDropped(item.supersededAt))
        .map((item) => `「${item.text}」`)
        .slice(0, 3);
    if (droppedSelfRef.length > 0)
        volatile.push(`我不再自称${droppedSelfRef.join('、')}了。`);
    const pending = active.find((item) => isOpenPending(item));
    if (pending !== undefined) {
        const line = pending.dueAt !== undefined
            ? `约好到点提一句：${pending.text}。`
            : `${ta}托我做的事：${pending.text}。`;
        volatile.push(line);
    }
    return { identity, volatile };
}
export function describePerson(card, options = {}) {
    const parts = describePersonParts(card, options);
    return [...parts.identity, ...parts.volatile];
}
