import { quoteInTexts } from '../memory/people_todo.js';
import { normalizeFactQuote } from '../memory/fact_quote.js';
import { normalizeQuote } from '../memory/people_facts.js';
import { validateFactExpr } from '../memory/fact_expr.js';
export function collectSelfFacts(drafts, turns) {
    const personaTurns = turns.filter((turn) => turn.role === 'persona' && turn.id !== undefined && turn.id !== '');
    const out = [];
    for (const draft of drafts) {
        const turn = personaTurns.find((entry) => quoteInTexts(draft.quote, [entry.text]));
        if (turn === undefined)
            continue;
        const quote = normalizeFactQuote({ chatId: turn.id ?? '', quote: draft.quote, at: turn.at ?? '' });
        if (quote === undefined)
            continue;
        if (out.some((item) => item.key === draft.key && item.quote.chatId === quote.chatId && item.quote.quote === quote.quote))
            continue;
        out.push({ key: draft.key, value: draft.value, quote, at: quote.at });
    }
    return out;
}
export function applySelfFacts(subjective, candidates) {
    if (subjective === undefined || candidates.length === 0)
        return 0;
    let applied = 0;
    for (const candidate of candidates) {
        const written = subjective.put({
            key: candidate.key,
            value: candidate.value,
            confidence: 0.6,
            basedOn: [candidate.quote.chatId],
            source: 'said',
        });
        if (written !== undefined)
            applied += 1;
    }
    return applied;
}
export function collectFacts(drafts, turns, pronoun = '他') {
    const userTurns = turns.filter((turn) => turn.role === 'user');
    const facts = [];
    for (const draft of drafts) {
        const evidence = draft.expr.evidence;
        const turn = userTurns.find((entry) => entry.id !== undefined && entry.id !== '' && quoteInTexts(evidence, [entry.text]));
        if (turn === undefined || turn.id === undefined)
            continue;
        const quote = normalizeQuote({ chatId: turn.id, quote: evidence, at: turn.at });
        if (quote === undefined)
            continue;
        if (facts.some((item) => item.text === quote.quote))
            continue;
        const checked = validateFactExpr(draft.expr, quote.quote, pronoun);
        if (!checked.ok || checked.expr === undefined || checked.claim === undefined)
            continue;
        facts.push({
            text: quote.quote,
            claim: checked.claim,
            expr: checked.expr,
            ...(checked.slot === undefined ? {} : { slot: checked.slot.slot, value: checked.slot.value }),
            why: draft.why,
            weight: draft.weight,
            quotes: [quote],
            ...(draft.replaces === undefined ? {} : { replaces: draft.replaces }),
        });
    }
    return facts;
}
const NEGATIVE_CUE = /(别|不想|不用|算了|烦|受不了|讨厌|不喜欢|不要|不准|不许|甭|不必)/u;
const SENTENCE_END = /[。！？!?；;\n]/u;
function bigrams(text) {
    const compact = text.replace(/[^\p{Script=Han}A-Za-z0-9]/gu, '');
    const out = new Set();
    for (let index = 0; index + 1 < compact.length; index += 1)
        out.add(compact.slice(index, index + 2));
    return out;
}
function sharedGrams(needle, hay) {
    const left = bigrams(needle);
    const right = bigrams(hay);
    let hit = 0;
    for (const gram of left)
        if (right.has(gram))
            hit += 1;
    return hit;
}
export function collectDislikes(drafts, turns) {
    const userTurns = turns.filter((turn) => turn.role === 'user');
    const sentences = userTurns.flatMap((turn) => turn.text.split(SENTENCE_END)
        .map((text) => ({ text: text.trim(), turn }))
        .filter((item) => item.text !== '' && NEGATIVE_CUE.test(item.text)));
    const out = [];
    for (const draft of drafts) {
        if (draft.kind !== 'dislike')
            continue;
        const said = draft.quote ?? '';
        if (said !== '') {
            const hit = userTurns.find((entry) => entry.id !== undefined && entry.id !== '' && quoteInTexts(said, [entry.text]));
            const quote = hit === undefined ? undefined : normalizeQuote({ chatId: hit.id ?? '', quote: said, at: hit.at });
            if (quote !== undefined) {
                out.push({ ...draft, quotes: [quote] });
                continue;
            }
        }
        let best;
        for (const sentence of sentences) {
            if (sentence.turn.id === undefined || sentence.turn.id === '')
                continue;
            const score = sharedGrams(`${draft.text}${draft.why}`, sentence.text);
            if (best === undefined || score > best.score || (score === best.score && (sentence.turn.at ?? '') > (best.turn.at ?? ''))) {
                best = { ...sentence, score };
            }
        }
        if (best !== undefined && (best.score > 0 || bigrams(draft.text).size === 0)) {
            const quote = normalizeQuote({ chatId: best.turn.id ?? '', quote: best.text, at: best.turn.at });
            if (quote !== undefined) {
                out.push({ ...draft, quotes: [quote] });
                continue;
            }
        }
        out.push({ ...draft, kind: 'pattern', quote: undefined });
    }
    return out;
}
export function groundImpressions(drafts, turns) {
    const userTurns = turns.filter((turn) => turn.role === 'user' && turn.id !== undefined && turn.id !== '');
    const out = [];
    for (const draft of drafts) {
        const said = (draft.quote ?? '').trim();
        let hit = said === '' ? undefined : userTurns.find((turn) => quoteInTexts(said, [turn.text]));
        let quoteText = said;
        if (hit === undefined) {
            const needle = compactOf(`${draft.text}${draft.why}`);
            let best;
            for (const turn of userTurns) {
                for (const piece of turn.text.split(SENTENCE_END)) {
                    const text = piece.trim();
                    if (text === '')
                        continue;
                    const run = longestRun(needle, compactOf(text));
                    if (run < 8)
                        continue;
                    if (best === undefined || run > best.run)
                        best = { turn, text, run };
                }
            }
            if (best === undefined)
                continue;
            hit = best.turn;
            quoteText = best.text;
        }
        const quote = normalizeQuote({ chatId: hit.id ?? '', quote: quoteText, at: hit.at });
        if (quote === undefined)
            continue;
        out.push({ ...draft, quote: quoteText, quotes: [quote] });
    }
    return out;
}
function longestRun(left, right) {
    if (left === '' || right === '')
        return 0;
    let best = 0;
    const row = new Array(right.length + 1).fill(0);
    for (let index = 1; index <= left.length; index += 1) {
        for (let other = right.length; other >= 1; other -= 1) {
            const value = left[index - 1] === right[other - 1] ? (row[other - 1] ?? 0) + 1 : 0;
            row[other] = value;
            if (value > best)
                best = value;
        }
    }
    return best;
}
function compactOf(text) {
    return text.replace(/[^\p{Script=Han}A-Za-z0-9]/gu, '');
}
export async function collectReviewedFacts(drafts, turns, who, guard, pronoun = '他') {
    const facts = collectFacts(drafts, turns, pronoun);
    if (guard === undefined || facts.length === 0)
        return facts;
    return guard.review({ who, facts, turns, pronoun });
}
