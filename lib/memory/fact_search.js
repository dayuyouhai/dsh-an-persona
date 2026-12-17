import { answerCardStateRank, buildClaimCards, buildSelfCards, evidenceQuotesOf, scoreAnswerCards } from './answer_card.js';
function hitsOf(query, cards, limit) {
    if (limit <= 0)
        return [];
    const scored = scoreAnswerCards(query, cards);
    scored.sort((left, right) => right.score - left.score
        || answerCardStateRank(right.card) - answerCardStateRank(left.card)
        || left.card.id.localeCompare(right.card.id));
    return scored.slice(0, limit).map(({ card, score }) => {
        const primaryQuote = card.primary === undefined
            ? undefined
            : { chatId: card.primary.chatId, quote: card.primary.quote, at: card.primary.at };
        return {
            source: card.source,
            id: card.id,
            key: card.key,
            text: card.source === 'self' ? `${card.key}：${card.answer}` : card.answer,
            at: primaryQuote?.at ?? card.recordedAt,
            ...(primaryQuote === undefined ? {} : { primary: primaryQuote }),
            evidence: evidenceQuotesOf(card),
            card,
            score,
            labels: card.labels,
        };
    });
}
export function searchSelfFacts(input) {
    const cards = buildSelfCards(input.current, input.labelsFor, input.chatById);
    return hitsOf(input.query, cards, input.limit);
}
export function searchClaimFacts(input) {
    const cards = buildClaimCards(input.claims, input.labelsFor, input.chatById);
    return hitsOf(input.query, cards, input.limit);
}
