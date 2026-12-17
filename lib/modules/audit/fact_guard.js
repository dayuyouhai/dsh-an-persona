import { normalizePersonId, personOfScope } from '../../core/identity.js';
import { dayBefore, evidenceInQuote, timeAnchor, windowOverlap } from '../../memory/fact_rules.js';
import { needsNli, parseFactExprJson, slotIsSingle, validateFactExpr } from '../../memory/fact_expr.js';
import { reconcileSlot, stripPolarity } from './fact_slot_rules.js';
import { createFactClaimStore } from '../../memory/fact_claim_store.js';
function stampOf(date) {
    return date.toISOString();
}
function idOf(prefix) {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
export function createFactGuard(deps) {
    const now = deps.now ?? (() => new Date());
    const store = createFactClaimStore(deps.db, { now });
    let running = false;
    let lastRunAt = '';
    const modeOf = () => deps.settings.current().factCheck.mode;
    const thresholdOf = () => {
        const value = deps.settings.current().factCheck.threshold;
        return typeof value === 'number' && Number.isFinite(value) ? value : 0.9;
    };
    const modelHashOf = () => deps.judge.status().model ?? '';
    const personIdOf = (scope) => {
        const normalized = normalizePersonId(scope);
        return normalized.ok ? normalized.personId : deps.personOf?.(scope) ?? personOfScope(scope);
    };
    const status = () => {
        const mode = modeOf();
        const model = deps.judge.status();
        const counts = store.counts();
        return {
            mode,
            target: mode === 'off' ? '关闭（只做结构闸，不产生新 active）' : `结构闸 + 本地 NLI 审计（${model.model ?? '未上传模型'}）`,
            threshold: thresholdOf(),
            model,
            pending: counts.pending,
            active: counts.active,
            rejected: counts.rejected,
            disputed: counts.disputed,
            superseded: counts.superseded,
            lastAt: lastRunAt === '' ? counts.lastAt : lastRunAt,
            running,
            byReason: counts.byReason,
            recent: counts.recent,
        };
    };
    const decide = async (input) => {
        let claim = input.claim.trim();
        let exprJson = '';
        let slot = '';
        let value = '';
        const base = {
            id: input.id,
            status: 'pending',
            reasonCode: '',
            evidence: '',
            verifier: '',
            quoteVerified: input.quoteVerified,
            nliLabel: '',
            nliConfidence: 0,
            nliMargin: 0,
            modelHash: modelHashOf(),
            validFrom: '',
            validTo: '',
        };
        const seed = (status, reasonCode) => {
            base.status = status;
            base.reasonCode = reasonCode;
            return {
                id: input.id,
                who: input.who,
                personId: input.personId,
                claim,
                expr: exprJson,
                quote: input.quote,
                quotes: input.quotes,
                chatId: input.chatId,
                quoteAt: input.quoteAt,
                quoteVerified: input.quoteVerified,
                status,
                reasonCode,
                evidence: base.evidence,
                verifier: base.verifier,
                nliLabel: base.nliLabel,
                nliConfidence: base.nliConfidence,
                nliMargin: base.nliMargin,
                modelHash: base.modelHash,
                slot,
                value,
                singleValue: slot === '' ? 0 : (slotIsSingle(slot) ? 1 : 0),
                statementId: input.chatId === '' ? '' : `st:${input.chatId}`,
                source: 'guard',
                revisionOf: '',
                polarity: input.expr?.polarity ?? 'positive',
                validFrom: base.validFrom,
                validTo: base.validTo,
                attempts: 0,
                lastError: reasonCode,
                nextAt: stampOf(new Date(now().getTime() + 20_000)),
            };
        };
        if (!input.quoteVerified) {
            base.evidence = input.expr?.evidence ?? '';
            base.reasonCode = input.quote === '' ? 'no_evidence' : 'quote_mismatch';
            return { review: base, seed: seed('rejected', base.reasonCode), claim };
        }
        if (input.expr === undefined) {
            base.evidence = input.quote;
            base.reasonCode = 'expr_missing';
            return { review: base, seed: seed('rejected', base.reasonCode), claim };
        }
        const checked = validateFactExpr(input.expr, input.quote, input.pronoun);
        if (!checked.ok || checked.expr === undefined || checked.claim === undefined) {
            base.evidence = input.expr.evidence;
            base.reasonCode = checked.reason ?? 'expr_invalid';
            return { review: base, seed: seed('rejected', base.reasonCode), claim };
        }
        exprJson = JSON.stringify(checked.expr);
        claim = checked.claim;
        slot = checked.slot?.slot ?? '';
        value = checked.slot?.value ?? '';
        base.evidence = checked.expr.evidence;
        base.verifier = 'expr';
        if (slot === '' || value === '') {
            base.reasonCode = 'slot_missing';
            return { review: base, seed: seed('rejected', base.reasonCode), claim };
        }
        if (input.mode === 'off') {
            base.reasonCode = 'nli_off';
            return { review: base, seed: seed('pending', base.reasonCode), claim };
        }
        const anchor = timeAnchor(checked.expr.evidence, input.quoteAt);
        base.validFrom = anchor.from;
        base.validTo = anchor.to;
        const reconcile = () => {
            if (slot === '' || value === '')
                return undefined;
            const verdict = reconcileSlot({
                slot,
                value,
                anchor,
                rows: store.activesInSlot(input.personId, slot, input.id),
            });
            if (verdict.status !== 'active') {
                if (verdict.conflictIds !== undefined)
                    base.conflictIds = verdict.conflictIds;
                return { review: base, seed: seed(verdict.status, verdict.reasonCode), claim };
            }
            if (verdict.supersedeIds !== undefined)
                base.supersedeIds = verdict.supersedeIds;
            return undefined;
        };
        if (!needsNli(checked.expr, claim, input.quote)) {
            base.verifier = 'expr+verbatim';
            const blocked = reconcile();
            if (blocked !== undefined)
                return blocked;
            base.reasonCode = 'verbatim';
            return { review: base, seed: seed('active', base.reasonCode), claim };
        }
        const verdicts = await Promise.resolve(deps.judge.judge([{ quote: input.quote, claim }], thresholdOf())).catch((error) => ({
            error: error instanceof Error ? error.message : String(error),
        }));
        if (!Array.isArray(verdicts) || verdicts.length === 0) {
            base.reasonCode = 'judge_error';
            return { review: base, seed: seed('pending', base.reasonCode), claim };
        }
        const verdict = verdicts[0];
        base.nliLabel = verdict.label;
        base.nliConfidence = verdict.confidence;
        base.nliMargin = verdict.margin ?? 1;
        base.verifier = `expr+local:nli:${base.modelHash || 'unknown'}`;
        if (verdict.verdict === 'unsupported') {
            base.reasonCode = 'nli_neutral';
            return { review: base, seed: seed('pending', base.reasonCode), claim };
        }
        if (verdict.verdict === 'contradicted') {
            base.reasonCode = 'nli_contradicted';
            return { review: base, seed: seed('disputed', base.reasonCode), claim };
        }
        if (verdict.evidence.trim() === '' || !evidenceInQuote(verdict.evidence, input.quote)) {
            base.reasonCode = 'judge_no_evidence';
            return { review: base, seed: seed('pending', base.reasonCode), claim };
        }
        if (base.nliMargin < 0.05) {
            base.reasonCode = 'nli_low_margin';
            return { review: base, seed: seed('pending', base.reasonCode), claim };
        }
        base.evidence = verdict.evidence;
        const blocked = reconcile();
        if (blocked !== undefined)
            return blocked;
        base.reasonCode = 'verified';
        return { review: base, seed: seed('active', base.reasonCode), claim };
    };
    const review = async (input) => {
        if (deps.enabled?.() === false)
            return input.facts;
        if (input.facts.length === 0)
            return input.facts;
        const userTurns = input.turns.filter((turn) => turn.role === 'user');
        const mode = modeOf();
        const personId = personIdOf(input.who);
        const out = [];
        for (const [index, fact] of input.facts.entries()) {
            const first = fact.quotes[0];
            const quote = first?.quote ?? fact.text;
            const chatId = first?.chatId ?? '';
            const quoteAt = first?.at ?? '';
            let source = userTurns.find((turn) => turn.id !== undefined && turn.id !== '' && turn.id === chatId);
            const quoteVerified = source !== undefined && source.text.includes(quote) && quote !== '';
            const id = idOf(`claim-${index}`);
            const result = await decide({
                id,
                who: input.who,
                personId,
                claim: fact.claim,
                ...(fact.expr === undefined ? {} : { expr: fact.expr }),
                quote,
                quotes: fact.quotes,
                chatId,
                quoteAt,
                quoteVerified,
                mode,
                pronoun: input.pronoun ?? '他',
            });
            const prior = out.filter((item) => item.review !== undefined && item.review.status !== 'rejected'
                && fact.slot !== undefined && fact.value !== undefined
                && item.slot === fact.slot && item.value !== undefined && item.value !== fact.value
                && (slotIsSingle(fact.slot) || stripPolarity(item.value) === stripPolarity(fact.value)));
            if (prior.length > 0 && result.review.status === 'active') {
                for (const item of prior) {
                    const review = item.review;
                    if (review === undefined)
                        continue;
                    review.status = 'disputed';
                    review.reasonCode = 'slot_conflict';
                    review.conflictIds = [...(review.conflictIds ?? []), result.review.id];
                }
                result.review.status = 'disputed';
                result.review.reasonCode = 'slot_conflict';
                result.review.conflictIds = [
                    ...(result.review.conflictIds ?? []),
                    ...prior.flatMap((item) => item.review === undefined ? [] : [item.review.id]).filter((id) => id !== result.review.id),
                ];
            }
            out.push({ ...fact, claim: result.claim, review: result.review });
        }
        return out;
    };
    const applyDecision = async (row) => {
        const expr = parseFactExprJson(row.expr);
        const result = await decide({
            id: row.id,
            who: row.who,
            personId: row.personId || personIdOf(row.who),
            claim: row.claim,
            ...(expr === undefined ? {} : { expr }),
            quote: row.quote,
            quotes: row.quotes,
            chatId: row.chatId,
            quoteAt: row.quoteAt,
            quoteVerified: row.quoteVerified,
            mode: modeOf(),
            pronoun: '他',
        });
        const next = result.seed;
        if (next.status === 'rejected' && next.reasonCode === 'duplicate_fact') {
            const existing = store.activesInSlot(next.personId, next.slot, row.id).find((item) => item.value.trim().toLowerCase() === next.value.trim().toLowerCase()
                && item.polarity === next.polarity
                && windowOverlap({ from: item.validFrom, to: item.validTo }, { from: next.validFrom, to: next.validTo }));
            if (existing !== undefined) {
                store.attachEvidence(existing.id, next.quotes);
                store.mark(row.id, {
                    status: 'superseded',
                    reasonCode: 'duplicate_fact',
                    supersededBy: existing.id,
                    attempts: row.attempts + 1,
                });
                store.event({
                    claimId: row.id,
                    actor: 'guard',
                    action: 'merge',
                    fromStatus: row.status,
                    toStatus: 'superseded',
                    reasonCode: 'duplicate_fact',
                    note: `into:${existing.id}`,
                });
                return store.get(row.id);
            }
        }
        store.mark(row.id, { ...next, attempts: row.attempts + 1 });
        if (next.status === 'active') {
            for (const oldId of result.review.supersedeIds ?? []) {
                const old = store.get(oldId);
                if (old === undefined || old.status !== 'active')
                    continue;
                store.mark(oldId, {
                    status: 'superseded',
                    reasonCode: 'superseded',
                    validTo: next.validFrom === '' ? old.validTo : dayBefore(next.validFrom),
                    supersededBy: row.id,
                });
                store.event({
                    claimId: oldId,
                    actor: 'guard',
                    action: 'supersede',
                    fromStatus: old.status,
                    toStatus: 'superseded',
                    reasonCode: 'superseded',
                    note: `by:${row.id}`,
                });
            }
        }
        if (next.status === 'disputed') {
            for (const conflictId of result.review.conflictIds ?? []) {
                const old = store.get(conflictId);
                if (old !== undefined) {
                    store.mark(conflictId, { status: 'disputed', reasonCode: 'slot_conflict' });
                    store.event({
                        claimId: conflictId,
                        actor: 'guard',
                        action: 'dispute',
                        fromStatus: old.status,
                        toStatus: 'disputed',
                        reasonCode: 'slot_conflict',
                    });
                }
            }
        }
        store.event({
            claimId: row.id,
            actor: 'guard',
            action: next.status === 'active' ? 'verify' : next.status,
            fromStatus: row.status,
            toStatus: next.status,
            reasonCode: next.reasonCode,
        });
        return store.get(row.id);
    };
    const runNow = async () => {
        if (running)
            return { ran: false, reason: 'busy', checked: 0, active: 0, rejected: 0, disputed: 0, pending: 0 };
        if (deps.enabled?.() === false)
            return { ran: false, reason: 'off', checked: 0, active: 0, rejected: 0, disputed: 0, pending: 0 };
        if (modeOf() === 'off')
            return { ran: false, reason: 'off', checked: 0, active: 0, rejected: 0, disputed: 0, pending: 0 };
        running = true;
        lastRunAt = stampOf(now());
        const rows = store.pending(5, now());
        let active = 0;
        let rejected = 0;
        let disputed = 0;
        let pending = 0;
        try {
            for (const row of rows) {
                const after = await applyDecision(row);
                if (after?.status === 'active')
                    active += 1;
                else if (after?.status === 'rejected')
                    rejected += 1;
                else if (after?.status === 'disputed')
                    disputed += 1;
                else
                    pending += 1;
            }
            if (rows.length > 0)
                deps.note(`fact-guard:checked=${rows.length}:active=${active}:rejected=${rejected}:disputed=${disputed}:pending=${pending}`);
            return { ran: true, checked: rows.length, active, rejected, disputed, pending };
        }
        finally {
            running = false;
        }
    };
    const reviewClaim = async (id, action) => {
        const row = store.get(id);
        if (row === undefined)
            return { ok: false, error: 'not-found' };
        if (action === 'recheck') {
            store.mark(id, { status: 'pending', reasonCode: 'recheck', nextAt: stampOf(now()) });
            store.event({ claimId: id, actor: 'panel', action: 'recheck', fromStatus: row.status, toStatus: 'pending' });
            return { ok: true };
        }
        if (action === 'reject') {
            store.mark(id, { status: 'rejected', reasonCode: 'human_rejected', reviewedBy: 'panel', reviewedAt: stampOf(now()) });
            store.event({ claimId: id, actor: 'panel', action: 'reject', fromStatus: row.status, toStatus: 'rejected', reasonCode: 'human_rejected' });
            return { ok: true };
        }
        if (action === 'dispute') {
            store.mark(id, { status: 'disputed', reasonCode: 'human_disputed', reviewedBy: 'panel', reviewedAt: stampOf(now()) });
            store.event({ claimId: id, actor: 'panel', action: 'dispute', fromStatus: row.status, toStatus: 'disputed', reasonCode: 'human_disputed' });
            return { ok: true };
        }
        if (!row.quoteVerified)
            return { ok: false, error: 'quote-not-verified' };
        if (row.status === 'active')
            return { ok: true };
        if (row.status === 'superseded')
            return { ok: false, error: 'superseded' };
        if (row.slot === '' || row.value === '' || row.statementId === '')
            return { ok: false, error: 'slot-missing' };
        const expr = parseFactExprJson(row.expr);
        if (expr === undefined)
            return { ok: false, error: 'expr-missing' };
        const checked = validateFactExpr(expr, row.quote);
        if (!checked.ok || checked.claim === undefined)
            return { ok: false, error: checked.reason ?? 'expr-invalid' };
        const anchor = timeAnchor(checked.expr?.evidence ?? expr.evidence, row.quoteAt);
        const personId = row.personId || personIdOf(row.who);
        const actives = store.activesInSlot(personId, row.slot, row.id);
        const verdict = reconcileSlot({ slot: row.slot, value: row.value, anchor, rows: actives });
        if (verdict.status === 'rejected' && verdict.reasonCode === 'duplicate_fact') {
            const existing = actives.find((item) => item.value.trim().toLowerCase() === row.value.trim().toLowerCase()
                && item.polarity === expr.polarity
                && windowOverlap({ from: item.validFrom, to: item.validTo }, { from: anchor.from, to: anchor.to }));
            if (existing !== undefined) {
                store.attachEvidence(existing.id, row.quotes);
                store.mark(id, {
                    status: 'superseded', reasonCode: 'duplicate_fact', supersededBy: existing.id,
                    reviewedBy: 'panel', reviewedAt: stampOf(now()),
                });
                store.event({
                    claimId: id, actor: 'panel', action: 'merge', fromStatus: row.status, toStatus: 'superseded',
                    reasonCode: 'duplicate_fact', note: `into:${existing.id}`,
                });
                return { ok: true };
            }
        }
        if (verdict.status === 'disputed')
            return { ok: false, error: 'slot-conflict' };
        store.mark(id, {
            status: 'active',
            reasonCode: 'human_verified',
            reviewedBy: 'panel',
            reviewedAt: stampOf(now()),
            validFrom: anchor.from,
            validTo: anchor.to,
            singleValue: row.singleValue,
            polarity: expr.polarity,
        });
        for (const oldId of verdict.supersedeIds ?? []) {
            const old = store.get(oldId);
            if (old === undefined || old.status !== 'active')
                continue;
            store.mark(oldId, {
                status: 'superseded', reasonCode: 'superseded',
                validTo: anchor.from === '' ? old.validTo : dayBefore(anchor.from), supersededBy: id,
            });
            store.event({
                claimId: oldId, actor: 'panel', action: 'supersede', fromStatus: old.status, toStatus: 'superseded',
                reasonCode: 'superseded', note: `by:${id}`,
            });
        }
        store.event({ claimId: id, actor: 'panel', action: 'confirm', fromStatus: row.status, toStatus: 'active', reasonCode: 'human_verified' });
        return { ok: true };
    };
    const ready = () => deps.judge.status().state === 'ready';
    const checkText = async (rows) => {
        if (modeOf() === 'off')
            return { error: 'off' };
        return deps.judge.judge(rows.map((row) => ({ quote: row.quote, claim: row.claim })), thresholdOf());
    };
    return {
        review,
        claimStore: store,
        runNow,
        status,
        ready,
        checkText,
        reload: () => deps.judge.reload(),
        list: (filter) => store.list(filter),
        get: (id) => store.get(id),
        events: (id) => store.events(id),
        reviewClaim,
        stop: () => { },
        dispose: async () => { },
    };
}
