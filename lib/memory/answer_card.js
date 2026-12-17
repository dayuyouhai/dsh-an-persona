import { FACT_SLOT_LABELS, SELF_FACT_KEYS, defaultLabelsFor } from './fact_labels.js';
import { bigramSetOf } from './grams.js';
const SELF_DISPLAY = {
    name_origin: '名字出处', nickname: '昵称', birthday: '生日', address: '住址', appearance: '外貌',
    voice: '声音', temper: '性格', boundary: '边界', liking: '喜好', dislike: '讨厌', fear: '害怕',
};
const SLOT_DISPLAY = {
    name: '名字', city: '住址', job: '工作', birthday: '生日', allergy: '过敏',
    diet: '饮食', pet: '宠物', family: '家人', preference: '偏好',
};
const STATE_RANK = { confirmed: 3, active: 2, said: 1, searched: 0 };
export function answerCardStateRank(card) {
    return STATE_RANK[card.state];
}
export function normalizeCardBare(value) {
    return value.replace(/[\s\p{P}\p{S}]+/gu, '').toLowerCase();
}
function gramsOf(value) {
    return bigramSetOf(value.toLowerCase());
}
function labelsOf(key, labelsFor, inline) {
    const out = [];
    const seen = new Set();
    for (const label of [...defaultLabelsFor(key), ...(labelsFor?.(key) ?? []), ...(inline ?? '').split(/\s+/u)]) {
        const trimmed = label.trim();
        if (trimmed === '' || seen.has(trimmed))
            continue;
        seen.add(trimmed);
        out.push(trimmed);
    }
    return out;
}
function roleOf(value) {
    if (value === 'user' || value === 'persona')
        return value;
    return 'unknown';
}
function placeEvidence(evidence, directRole) {
    const unique = new Map();
    for (const item of evidence) {
        const key = `${item.chatId}\u0000${item.quote}`;
        if (!unique.has(key))
            unique.set(key, item);
    }
    const sorted = [...unique.values()].sort((left, right) => left.at.localeCompare(right.at) || left.chatId.localeCompare(right.chatId));
    const direct = sorted.filter((item) => item.role === directRole);
    const primary = direct[0];
    const later = direct.slice(1).map((item) => ({ ...item, relation: 'later' }));
    const replays = sorted.filter((item) => item.role !== directRole).map((item) => ({ ...item, relation: 'replay' }));
    return { direct, later, replays, primary: primary === undefined ? undefined : { ...primary, relation: 'primary' } };
}
export function buildSelfCards(current, labelsFor, chatById) {
    const cards = [];
    for (const key of SELF_FACT_KEYS) {
        const row = current[key];
        if (row === undefined || row.value.trim() === '')
            continue;
        const evidence = [];
        const unresolved = [];
        for (const id of row.basedOn ?? []) {
            const chat = chatById?.(id);
            if (chat === undefined || typeof chat.text !== 'string' || chat.text.trim() === '') {
                unresolved.push(id);
                continue;
            }
            evidence.push({
                chatId: id, quote: chat.text, at: chat.at ?? row.at,
                role: roleOf(chat.role), relation: 'later',
            });
        }
        const placed = placeEvidence(evidence, 'persona');
        const replays = placed.replays.map((item) => item);
        const primary = placed.primary;
        cards.push({
            id: `self:${key}`,
            source: 'self',
            key,
            slot: key,
            label: SELF_DISPLAY[key] ?? key,
            answer: row.value,
            state: row.source === 'confirmed' ? 'confirmed' : row.source === 'searched' ? 'searched' : 'said',
            sourceLevel: row.source ?? 'said',
            recordedAt: row.at,
            updatedAt: row.at,
            labels: labelsOf(`self:${key}`, labelsFor, row.label),
            ...(primary === undefined ? {} : { primary }),
            evidence: placed.direct,
            later: placed.later,
            replays,
            unresolved,
            legacyQuotes: [],
        });
    }
    return cards;
}
export function buildClaimCards(claims, labelsFor, chatById) {
    const cards = [];
    for (const claim of claims) {
        const evidence = [];
        const unresolved = [];
        for (const quote of claim.quotes ?? []) {
            const chat = chatById?.(quote.chatId);
            if (chat === undefined) {
                unresolved.push(`${quote.chatId}:${quote.quote}`);
                continue;
            }
            const role = roleOf(chat.role);
            evidence.push({
                chatId: quote.chatId, quote: quote.quote, at: quote.at,
                role, relation: 'replay',
            });
        }
        const placed = placeEvidence(evidence, 'user');
        cards.push({
            id: `claim:${claim.id}`,
            source: 'claim',
            key: claim.slot,
            slot: claim.slot,
            label: SLOT_DISPLAY[claim.slot] ?? FACT_SLOT_LABELS[claim.slot]?.split(' ')[0] ?? (claim.slot || '事实'),
            answer: claim.text.trim() === '' ? claim.value : claim.text,
            state: claim.source === 'human' ? 'confirmed' : 'active',
            sourceLevel: claim.source,
            recordedAt: claim.validFrom || claim.updatedAt,
            updatedAt: claim.updatedAt || claim.validFrom,
            labels: labelsOf(`slot:${claim.slot}`, labelsFor),
            ...(placed.primary === undefined ? {} : { primary: placed.primary }),
            evidence: placed.direct,
            later: placed.later,
            replays: placed.replays,
            unresolved,
            legacyQuotes: claim.legacyQuotes ?? [],
        });
    }
    return cards;
}
export function cardById(cards) {
    return new Map(cards.map((card) => [card.id, card]));
}
export function cardTextOf(card) {
    const lines = [`答案卡｜${card.label}：${card.answer}`];
    if (card.primary !== undefined) {
        if (normalizeCardBare(card.primary.quote) !== normalizeCardBare(card.answer)) {
            lines.push(`最早原话（${card.primary.role === 'user' ? '他说' : '她说'}）：${card.primary.quote}`);
        }
    }
    else {
        lines.push('（未找到可读原话，仅有记录；不能当作已确认原话引用）');
    }
    const extra = card.later.length + card.replays.length;
    if (extra > 0) {
        const tail = card.later.length > 0 ? `${extra} 条后续提及/复述` : `${card.replays.length} 条复述`;
        lines.push(`另有 ${tail}（不算独立确认）`);
    }
    if (card.legacyQuotes.length > 0) {
        lines.push(`另有 ${card.legacyQuotes.length} 条旧证据无指针（只留档，不计入依据）`);
    }
    return lines.join('\n');
}
export function cardRefOf(card) {
    return {
        id: card.id,
        source: card.source,
        label: card.label,
        primaryChatId: card.primary?.chatId ?? '',
        evidenceChatIds: card.evidence.map((item) => item.chatId),
    };
}
export function scoreAnswerCards(query, cards) {
    const grams = [...gramsOf(query)];
    if (grams.length === 0)
        return [];
    return cards.map((card) => {
        const labelGrams = new Set();
        for (const label of [card.label, ...card.labels])
            for (const gram of gramsOf(label))
                labelGrams.add(gram);
        const answerGrams = gramsOf(`${card.key} ${card.answer}`);
        const quoteGrams = new Set();
        for (const item of card.evidence)
            for (const gram of gramsOf(item.quote))
                quoteGrams.add(gram);
        let score = 0;
        for (const gram of grams) {
            if (labelGrams.has(gram))
                score += 3;
            else if (answerGrams.has(gram))
                score += 2;
            else if (quoteGrams.has(gram))
                score += 1;
        }
        return { card, score };
    }).filter((item) => item.score > 0);
}
export function searchAnswerCards(query, cards, limit) {
    if (limit <= 0)
        return [];
    const scored = scoreAnswerCards(query, cards);
    scored.sort((left, right) => right.score - left.score
        || STATE_RANK[right.card.state] - STATE_RANK[left.card.state]
        || left.card.id.localeCompare(right.card.id));
    return scored.slice(0, limit).map((item) => item.card);
}
export function evidenceQuotesOf(card) {
    return card.evidence.map((item) => ({ chatId: item.chatId, quote: item.quote, at: item.at }));
}
