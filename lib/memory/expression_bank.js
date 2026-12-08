import { V6_CATALOG } from './persona_catalog_v6.js';
const ALL_STYLES = ['soft', 'play', 'neutral', 'dry'];
const FACE_LIMIT = 3;
const STYLE_BY_VOICE = {
    'c.reg.casual': ['soft', 'play', 'neutral'],
    'c.reg.gentle_written': ['neutral', 'dry'],
    'c.reg.work_brief': ['dry', 'neutral'],
    'c.reg.academic': ['dry', 'neutral'],
    'c.reg.classical': ['neutral'],
    'c.reg.meme': ['play', 'soft', 'neutral'],
    'c.reg.deadpan': ['dry', 'neutral'],
    'c.reg.narrative': ['neutral', 'soft'],
    'c.reg.broadcast': ['neutral', 'soft'],
    'c.reg.jianghu': ['dry', 'neutral'],
    'c.reg.youth': ['soft', 'play', 'neutral'],
    'c.reg.mature': ['dry', 'neutral'],
    'c.reg.soft': ['soft', 'play', 'neutral'],
    'c.reg.detached': ['dry', 'neutral'],
    'c.reg.poetic': ['neutral'],
    'c.reg.machine': ['dry', 'neutral'],
};
const KINDS_BY_CHOICE = {
    't.emoji.kaomoji': ['kaomoji'],
    't.emoji.unicode': ['emoji'],
    't.emoji.mix': ['kaomoji', 'emoji'],
};
function allowedStyles(voiceId) {
    if (voiceId === null)
        return ALL_STYLES;
    return STYLE_BY_VOICE[voiceId] ?? ALL_STYLES;
}
function candidatesFor(intentId, kinds, styles) {
    return V6_CATALOG.expressionBank.faces
        .filter((face) => face.intents.includes(intentId))
        .filter((face) => kinds.includes(face.kind))
        .filter((face) => face.styles.some((style) => styles.includes(style)))
        .sort((left, right) => left.rank - right.rank);
}
function pickFaces(candidates, kinds) {
    const quotas = kinds.length > 1 ? [2, 1] : [FACE_LIMIT];
    const picked = [];
    for (const [index, kind] of kinds.entries()) {
        const quota = quotas[index] ?? 0;
        picked.push(...candidates.filter((face) => face.kind === kind).slice(0, quota));
    }
    for (const face of candidates) {
        if (picked.length >= FACE_LIMIT)
            break;
        if (!picked.some((item) => item.id === face.id))
            picked.push(face);
    }
    return picked;
}
export function expressionLines(emojiChoice, voiceId) {
    if (emojiChoice === null || emojiChoice === 't.emoji.none')
        return [];
    const kinds = KINDS_BY_CHOICE[emojiChoice];
    if (kinds === undefined)
        return [];
    const styles = allowedStyles(voiceId);
    const rows = [];
    for (const intent of V6_CATALOG.expressionBank.intents) {
        const candidates = candidatesFor(intent.id, kinds, styles);
        const picked = pickFaces(candidates, kinds);
        if (picked.length > 0)
            rows.push(`${intent.label}：${picked.map((face) => face.glyph).join(' / ')}`);
    }
    if (rows.length === 0)
        return [];
    const mixRule = kinds.length > 1 ? '一条里只选一种，别同一句又颜文字又 emoji。' : '';
    return [
        `【表情】不是句号，位置也不限：句首、半句中间、单独一行都行，别只挂句尾；只在情绪明显、关系合适时用；一条消息最多一个，连续两条别重复；正事、代码、数字、链接、公开线不加；没有合适的就不加。每组是候选，不是排序，别总拿第一张。${mixRule}`,
        ...rows,
    ];
}
