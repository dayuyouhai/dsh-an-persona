import { itemOf } from './evidence_pack.js';
import { roughTokens } from './token_budget.js';
export function objectPack(route) {
    if (route.decision === 'ask')
        return undefined;
    if (route.decision === 'cluster')
        return clusterPack(route);
    const items = route.candidates.map((candidate) => itemOf('object', hitOf(candidate), candidate.quote, false, true));
    const chars = items.reduce((sum, item) => sum + item.full.length, 0);
    const tokens = items.reduce((sum, item) => sum + roughTokens(item.full), 0);
    return {
        items,
        coverage: { object: { status: 'hit', required: true, items: items.length } },
        gaps: [],
        complete: true,
        chars,
        tokens,
    };
}
function clusterPack(route) {
    const cluster = route.cluster;
    const count = cluster?.count ?? route.candidates.length;
    const representatives = cluster?.representatives?.slice(0, 5) ?? route.candidates.slice(0, 5).map((candidate) => candidate.canonical);
    const label = cluster?.label ?? '对象集合';
    return {
        items: [],
        coverage: { object: { status: 'weak', required: true, items: 0 } },
        gaps: [{
                slot: 'object',
                required: true,
                reason: 'cluster',
                hint: `“${label}”命中 ${count} 条对象，超过 5 条：${representatives.join('、')}。只问一句要哪一条，不要替用户选，不要编造没有出现的对象。`,
            }],
        complete: false,
        chars: 0,
        tokens: 0,
    };
}
function hitOf(candidate) {
    const first = candidate.quote.split('\n').find((line) => line.trim() !== '')?.trim() ?? candidate.quote;
    return {
        kind: 'records',
        id: candidate.member_id || candidate.object_id,
        sourceScope: 'owner',
        personId: '',
        at: candidate.date,
        text: candidate.quote,
        focus: first,
        provenance: 'primary',
        trusted: true,
        score: candidate.confidence,
    };
}
