import { lineHits } from './lookup_kernel.js';
import { searchClaimFacts } from './fact_search.js';
import { cardRefOf, cardTextOf } from './answer_card.js';
export function renderFact(ctx) {
    const { deps, query, limit, personId, audience } = ctx;
    if (audience !== 'owner')
        return [];
    const claims = deps.facts?.active(personId) ?? [];
    if (claims.length === 0)
        return [];
    const hits = searchClaimFacts({
        query,
        limit: Math.min(2, limit),
        claims,
        ...(deps.factLabels === undefined ? {} : { labelsFor: (key) => deps.factLabels?.labelsFor(key) ?? [] }),
        ...(deps.chatById === undefined ? {} : { chatById: deps.chatById }),
    });
    return lineHits(ctx, hits.map((hit) => ({
        text: cardTextOf(hit.card),
        id: hit.id,
        at: hit.at,
        evidence: hit.evidence.map((item) => item.chatId),
        provenance: 'statement',
        trusted: true,
        card: cardRefOf(hit.card),
    })));
}
