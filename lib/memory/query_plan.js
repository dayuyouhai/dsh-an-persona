import { aliasQueries } from './events.js';
import { queryTerms } from './mind_keywords.js';
const INTENT_RULES = [
    [/日记|日段|周记|随笔|那篇|这篇|那天写的/u, 'time_record'],
    [/提示词|那张图|那个文件|那段代码|表格|文档|附件|截图/u, 'artifact'],
    [/我说过|我说|原话|怎么说的|上次说|我说的/u, 'quote'],
    [/喜欢|讨厌|习惯|答应|承诺|说好|过敏|生日|忌口|不吃|偏好|介意|名字|典故|由来|出处|来历|来处|起名|取名|取这名|小名|你是谁|多大|住哪|长什么样/u, 'fact'],
];
const TIME_WORDS = /第一次|第一句|第一回|头一句|头一回|头一次|最开始|最初|初次|刚认识|最早|最近一次|上次|最近/gu;
const QUERY_ALIASES = [
    ['讨厌', ['不喜欢']],
    ['受不了', ['不喜欢']],
    ['烦', ['不喜欢']],
];
const TYPE_HINTS = [
    [/聊天|对话/u, 'chat'],
    [/日记|日段/u, 'records'],
    [/附件|图片|文件/u, 'file'],
    [/事件/u, 'events'],
];
function unique(values) {
    return [...new Set(values.filter((value) => value !== ''))];
}
function addPiece(piece, terms, ftsTerms) {
    const clean = piece.replace(TIME_WORDS, '').trim();
    if (clean === '')
        return;
    if (/^[\u4e00-\u9fa5]{5,}$/u.test(clean)) {
        for (const word of queryTerms(clean)) {
            for (const alias of aliasQueries(word)) {
                const lower = alias.toLowerCase();
                terms.push(lower);
                ftsTerms.push(lower);
            }
        }
        return;
    }
    for (const alias of aliasQueries(clean)) {
        const lower = alias.toLowerCase();
        terms.push(lower);
        ftsTerms.push(lower);
    }
}
export function planQuery(text) {
    const source = text.trim();
    const exactTerms = [];
    const residual = source.replace(/[「“"]([^」”"]{1,30})[」”"]/gu, (_whole, inner) => {
        const term = inner.trim();
        if (term.length >= 2)
            exactTerms.push(term);
        return ' ';
    });
    const terms = [];
    const ftsTerms = [];
    for (const piece of residual.split(/[\s,，、;；/]+/u))
        addPiece(piece, terms, ftsTerms);
    for (const [cue, aliases] of QUERY_ALIASES) {
        if (!source.includes(cue))
            continue;
        for (const alias of aliases) {
            terms.push(alias);
            ftsTerms.push(alias);
            for (const word of queryTerms(alias)) {
                terms.push(word);
                ftsTerms.push(word);
            }
        }
    }
    const order = /第一次|第一句|第一回|头一句|头一回|头一次|最开始|最初|初次|刚认识|最早/u.test(source)
        ? 'oldest'
        : /最近一次|上次|刚才|最近/u.test(source)
            ? 'recent'
            : undefined;
    const memoryTypes = [];
    for (const [pattern, kind] of TYPE_HINTS) {
        if (pattern.test(source))
            memoryTypes.push(kind);
    }
    const intent = INTENT_RULES.find(([pattern]) => pattern.test(source))?.[1] ?? 'general';
    return {
        text: source,
        exactTerms: unique(exactTerms),
        terms: unique(terms),
        ftsTerms: unique(ftsTerms),
        entities: [],
        ...(order === undefined ? {} : { order }),
        memoryTypes: unique(memoryTypes),
        intent,
    };
}
export function planNeedles(plan) {
    return unique([...plan.exactTerms, ...plan.terms]).map((value) => value.toLowerCase());
}
export function planFtsNeedles(plan) {
    return unique([...plan.exactTerms, ...plan.ftsTerms]).map((value) => value.toLowerCase());
}
