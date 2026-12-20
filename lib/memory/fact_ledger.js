import { randomUUID } from 'node:crypto';
import { localDateKey } from '../core/time.js';
import { dayBefore } from './fact_rules.js';
import { parseFactExprJson, validateFactExpr } from './fact_expr.js';
import { createFactClaimStore } from './fact_claim_store.js';
function today() {
    return localDateKey(Date.now());
}
function errorText(error) {
    return error instanceof Error ? error.message : String(error);
}
export function createFactLedger(db, store = createFactClaimStore(db)) {
    const revise = (id, input) => {
        const old = store.get(id);
        if (old === undefined)
            return { ok: false, error: 'fact-claim-not-found' };
        if (old.status !== 'active')
            return { ok: false, error: 'fact-claim-not-active' };
        const oldExpr = parseFactExprJson(old.expr);
        if (oldExpr === undefined)
            return { ok: false, error: 'fact-claim-expr-missing' };
        const value = input.value?.trim();
        const expr = input.expr ?? (value === undefined || value === ''
            ? oldExpr
            : { ...oldExpr, object: value, evidence: oldExpr.evidence });
        const checked = validateFactExpr(expr, old.quote, /(?:^|听说|，)(Ta|他|她|它)/u.exec(old.claim)?.[1] ?? '他');
        if (!checked.ok)
            return { ok: false, error: checked.reason ?? 'fact-claim-invalid' };
        const nowIso = new Date().toISOString();
        const nextId = `fc-human-${randomUUID()}`;
        const seed = {
            ...old,
            id: nextId,
            claim: checked.claim ?? old.claim,
            expr: JSON.stringify(checked.expr),
            source: 'human',
            revisionOf: id,
            statementId: input.statementId ?? old.statementId,
            status: 'active',
            reasonCode: input.reason ?? 'human_revise',
            slot: checked.slot?.slot ?? old.slot,
            value: checked.slot?.value ?? old.value,
            polarity: expr.polarity,
            singleValue: old.singleValue,
            validFrom: today(),
            validTo: '',
            attempts: 0,
            lastError: '',
            nextAt: nowIso,
        };
        const run = () => {
            store.mark(id, {
                status: 'superseded',
                reasonCode: 'human_revise',
                validTo: dayBefore(seed.validFrom),
                supersededBy: nextId,
            });
            const inserted = store.insert([seed], { dedupe: false })[0];
            if (inserted === undefined)
                return { ok: false, error: 'fact-claim-insert-failed' };
            store.event({
                claimId: nextId,
                actor: 'human',
                action: 'revise',
                fromStatus: 'active',
                toStatus: 'active',
                reasonCode: seed.reasonCode,
                note: `from:${id}`,
            });
            return { ok: true, claim: inserted };
        };
        if (db === undefined)
            return { ok: false, error: 'fact-claim-no-db' };
        db.exec('BEGIN IMMEDIATE');
        try {
            const result = run();
            if (!result.ok) {
                db.exec('ROLLBACK');
                return result;
            }
            db.exec('COMMIT');
            return result;
        }
        catch (error) {
            db.exec('ROLLBACK');
            return { ok: false, error: errorText(error) };
        }
    };
    const retract = (id, reason = 'human_retracted') => {
        const old = store.get(id);
        if (old === undefined)
            return { ok: false, error: 'fact-claim-not-found' };
        if (old.status !== 'active')
            return { ok: false, error: 'fact-claim-not-active' };
        store.mark(id, {
            status: 'rejected',
            reasonCode: reason,
            validTo: today(),
            supersededBy: '',
        });
        store.event({
            claimId: id,
            actor: 'human',
            action: 'retract',
            fromStatus: 'active',
            toStatus: 'rejected',
            reasonCode: reason,
        });
        const claim = store.get(id);
        return claim === undefined ? { ok: false, error: 'fact-claim-not-found' } : { ok: true, claim };
    };
    return {
        ...store,
        revise,
        retract,
        hasActiveFor(personId) {
            if (personId === '')
                return false;
            return store.list({ status: 'active', limit: 500 }).some((row) => row.personId === personId);
        },
    };
}
