import { createHash } from 'node:crypto';
import { queryTerms } from './mind_keywords.js';
import { planFtsNeedles, planQuery } from './query_plan.js';
import { tokenFields } from './db/text.js';
export const POINTER_CHARS = 90;
export function contentKeyOf(hit) {
    const preset = (hit.contentHash ?? '').trim();
    if (preset !== '')
        return preset;
    const focus = (hit.focusKey ?? '').trim();
    if (focus !== '')
        return createHash('sha1').update(focus).digest('hex').slice(0, 10);
    return createHash('sha1').update(hit.text.replace(/\s+/gu, ' ').trim()).digest('hex').slice(0, 10);
}
export function handleOf(hit) {
    return `#${contentKeyOf(hit).slice(0, 8)}`;
}
export function usableHit(hit) {
    const text = hit.text.trim();
    return text !== '' && !text.startsWith('（');
}
const HEADER_LINE = /^(日段|日记|每日日记|会话摘要|总结|摘要|记录|笔记)\s*[·:：]?\s*[\d年月日\-./]+$/u;
function summaryLineOf(text) {
    const lines = text
        .split('\n')
        .map((line) => line.replace(/^[\s\-*·]+/u, '').replace(/[ \t]+/gu, ' ').trim())
        .filter((line) => line !== '');
    const informative = (line) => line.length >= 12 && !HEADER_LINE.test(line);
    return lines.find(informative) ?? lines[0] ?? '';
}
export function pointerLineOf(hit, handle, chars = POINTER_CHARS) {
    const focused = (hit.focus ?? '').split('\n')[0]?.trim() ?? '';
    const flat = focused !== '' ? focused : summaryLineOf(hit.text);
    const body = flat.length > chars - handle.length - 1 ? `${flat.slice(0, Math.max(1, chars - handle.length - 2))}…` : flat;
    return `${handle} ${body}`.trim();
}
export function sharesQuery(text, tokens) {
    if (tokens.length === 0)
        return true;
    const fields = tokenFields(text);
    const present = new Set(`${fields.bg} ${fields.ug}`.split(' '));
    return tokens.some((token) => present.has(token));
}
const PROVENANCE_RANK = {
    primary: 0,
    statement: 1,
    derived: 2,
};
export function pickFacts(hits, options) {
    const max = Math.max(1, options.max ?? 5);
    const maxDerived = Math.max(0, options.maxDerived ?? 1);
    const planned = planFtsNeedles(planQuery(options.query));
    const bare = options.query.trim() === '';
    const tokens = [...planned, ...planned.flatMap((term) => queryTerms(term))];
    const seen = new Set();
    const kept = [];
    let derived = 0;
    const ordered = hits
        .map((hit, index) => ({ hit, index }))
        .sort((left, right) => {
        const rank = PROVENANCE_RANK[left.hit.provenance ?? 'primary'] - PROVENANCE_RANK[right.hit.provenance ?? 'primary'];
        return rank !== 0 ? rank : left.index - right.index;
    });
    for (const { hit } of ordered) {
        if (kept.length >= max)
            break;
        if (!usableHit(hit))
            continue;
        const key = contentKeyOf(hit);
        if (seen.has(key))
            continue;
        seen.add(key);
        if (hit.id.startsWith('chunk:'))
            continue;
        if ((hit.provenance ?? 'primary') === 'derived' && derived >= maxDerived)
            continue;
        const handle = handleOf(hit);
        if (options.muted.has(handle))
            continue;
        const focus = hit.focus ?? hit.text;
        if (options.gate !== 'wide' && hit.trusted !== true && !bare && !sharesQuery(focus, tokens))
            continue;
        if ((hit.provenance ?? 'primary') === 'derived')
            derived += 1;
        kept.push({
            hit: { ...hit, handle, text: pointerLineOf(hit, handle) },
            full: hit.text,
        });
    }
    return kept;
}
