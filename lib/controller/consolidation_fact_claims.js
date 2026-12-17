import { slotIsSingle } from '../memory/fact_expr.js';
import { dayBefore, windowOverlap } from '../memory/fact_rules.js';
export function applyFactClaims(deps, facts, activeFacts, scope, personId, nowIso = new Date().toISOString(), options = {}) {
    if (deps.factClaims !== undefined && facts.length > 0) {
        const store = deps.factClaims;
        const mergedDuplicates = new Set();
        for (const item of facts) {
            const review = item.review;
            if (review === undefined || review.status !== 'rejected' || review.reasonCode !== 'duplicate_fact')
                continue;
            const slot = item.slot ?? '';
            const value = (item.value ?? '').trim();
            const polarity = item.expr?.polarity ?? 'positive';
            if (slot === '' || value === '')
                continue;
            const active = store.activesInSlot(personId, slot, review.id).find((row) => row.value.trim().toLowerCase() === value.toLowerCase()
                && row.polarity === polarity
                && windowOverlap({ from: row.validFrom, to: row.validTo }, { from: review.validFrom, to: review.validTo }));
            if (active === undefined)
                continue;
            store.attachEvidence(active.id, item.quotes);
            store.event({
                claimId: active.id,
                actor: 'consolidation',
                action: 'attach',
                fromStatus: 'active',
                toStatus: 'active',
                reasonCode: 'same_answer',
                note: `claim:${review.id}`,
            });
            mergedDuplicates.add(review.id);
        }
        for (const item of facts) {
            const review = item.review;
            if (review === undefined || review.status !== 'active')
                continue;
            const first = item.quotes[0];
            const existingEvidence = store.findByEvidence({
                who: scope, chatId: first?.chatId ?? '', quote: item.text, quoteAt: first?.at ?? '',
            });
            if (existingEvidence?.status === 'active')
                continue;
            const slot = item.slot ?? '';
            const value = (item.value ?? '').trim();
            const polarity = item.expr?.polarity ?? 'positive';
            if (slot === '' || value === '')
                continue;
            const active = store.activesInSlot(personId, slot, review.id).find((row) => row.value.trim().toLowerCase() === value.toLowerCase()
                && row.polarity === polarity
                && windowOverlap({ from: row.validFrom, to: row.validTo }, { from: review.validFrom, to: review.validTo }));
            if (active === undefined)
                continue;
            store.attachEvidence(active.id, item.quotes);
            store.event({
                claimId: active.id, actor: 'consolidation', action: 'attach', fromStatus: 'active', toStatus: 'active',
                reasonCode: 'same_answer', note: `claim:${review.id}`,
            });
            mergedDuplicates.add(review.id);
        }
        const usable = facts.filter((item) => !mergedDuplicates.has(item.review?.id ?? '')
            && !(options.skipRejected === true && item.review?.status === 'rejected'));
        const reused = new Set();
        const fresh = usable.filter((item) => {
            const first = item.quotes[0];
            const existing = store.findByEvidence({
                who: scope,
                chatId: first?.chatId ?? '',
                quote: item.text,
                quoteAt: first?.at ?? '',
            });
            if (existing?.status !== 'active')
                return true;
            if (item.quotes.length > 0)
                store.attachEvidence(existing.id, item.quotes);
            if (item.review !== undefined)
                reused.add(item.review.id);
            return false;
        });
        const seeds = fresh.flatMap((item) => {
            const review = item.review;
            if (review === undefined)
                return [];
            const first = item.quotes[0];
            return [{
                    id: review.id,
                    who: scope,
                    personId,
                    claim: item.claim,
                    expr: item.expr === undefined ? '' : JSON.stringify(item.expr),
                    quote: item.text,
                    quotes: item.quotes,
                    chatId: first?.chatId ?? '',
                    quoteAt: first?.at ?? '',
                    quoteVerified: review.quoteVerified,
                    status: review.status,
                    reasonCode: review.reasonCode,
                    evidence: review.evidence,
                    verifier: review.verifier,
                    nliLabel: review.nliLabel,
                    nliConfidence: review.nliConfidence,
                    nliMargin: review.nliMargin,
                    modelHash: review.modelHash,
                    slot: item.slot ?? '',
                    value: item.value ?? '',
                    singleValue: item.slot === undefined || item.slot === '' ? 0 : (slotIsSingle(item.slot) ? 1 : 0),
                    statementId: first?.chatId === undefined || first.chatId === '' ? '' : `st:${first.chatId}`,
                    source: 'guard',
                    revisionOf: '',
                    polarity: item.expr?.polarity ?? 'positive',
                    validFrom: review.validFrom !== undefined && review.validFrom !== '' ? review.validFrom : (first?.at ?? '').slice(0, 10),
                    validTo: review.validTo ?? '',
                    attempts: 0,
                    lastError: review.status === 'pending' || review.status === 'rejected' || review.status === 'disputed'
                        ? review.reasonCode
                        : '',
                    nextAt: new Date(Date.parse(nowIso) + (review.status === 'pending' ? 20_000 : 0)).toISOString(),
                }];
        });
        deps.factClaims.insert(seeds);
        for (const item of activeFacts) {
            if (item.review === undefined)
                continue;
            if (reused.has(item.review.id) || mergedDuplicates.has(item.review.id))
                continue;
            deps.factClaims.event({
                claimId: item.review.id,
                actor: 'consolidation',
                action: 'verify',
                fromStatus: 'pending',
                toStatus: 'active',
                reasonCode: item.review.reasonCode,
            });
        }
        for (const item of fresh) {
            for (const conflictId of item.review?.conflictIds ?? []) {
                deps.factClaims.mark(conflictId, { status: 'disputed', reasonCode: 'slot_conflict' });
                deps.factClaims.event({
                    claimId: conflictId,
                    actor: 'guard',
                    action: 'dispute',
                    fromStatus: 'active',
                    toStatus: 'disputed',
                    reasonCode: 'slot_conflict',
                });
            }
            for (const oldId of item.review?.supersedeIds ?? []) {
                const old = deps.factClaims.get(oldId);
                if (old === undefined || old.status !== 'active')
                    continue;
                const until = item.review?.validFrom ?? '';
                deps.factClaims.mark(oldId, {
                    status: 'superseded',
                    reasonCode: 'superseded',
                    validTo: until === '' ? old.validTo : dayBefore(until),
                    supersededBy: item.review?.id ?? '',
                });
                deps.factClaims.event({
                    claimId: oldId,
                    actor: 'guard',
                    action: 'supersede',
                    fromStatus: 'active',
                    toStatus: 'superseded',
                    reasonCode: 'superseded',
                    note: `by:${item.review?.id ?? ''}`,
                });
            }
        }
        return;
    }
}
