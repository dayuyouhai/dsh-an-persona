import { parseFactExprJson, slotIsSingle, validateFactExpr } from './fact_expr.js';
import { windowOverlap } from './fact_rules.js';
import { mergeFactQuotes, normalizeFactQuote, parseFactQuotes } from './fact_quote.js';
function text(value) {
    return typeof value === 'string' ? value : '';
}
function numeric(value, fallback = 0) {
    if (typeof value === 'number' && Number.isFinite(value))
        return value;
    if (typeof value === 'bigint')
        return Number(value);
    if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value)))
        return Number(value);
    return fallback;
}
function bool(value) {
    return value === 1 || value === true || value === '1';
}
function fallbackOf(row) {
    return normalizeFactQuote({
        quote: text(row.quote),
        chatId: text(row.chatId ?? row.chat_id),
        at: text(row.quoteAt ?? row.quote_at),
    });
}
function seedQuotes(seed) {
    const fallback = normalizeFactQuote({ chatId: seed.chatId, quote: seed.quote, at: seed.quoteAt });
    const parsed = parseFactQuotes(seed.quotes, fallback);
    return mergeFactQuotes(undefined, parsed.quotes);
}
function rowOf(raw) {
    const fallback = fallbackOf(raw);
    const parsed = parseFactQuotes(raw['quotes'], fallback);
    return {
        id: text(raw['id']),
        who: text(raw['who']),
        personId: text(raw['person_id']),
        claim: text(raw['claim']),
        expr: text(raw['expr_json']),
        quote: text(raw['quote']),
        quotes: parsed.quotes,
        ...(parsed.legacy.length === 0 ? {} : { legacyQuotes: parsed.legacy }),
        chatId: text(raw['chat_id']),
        quoteAt: text(raw['quote_at']),
        quoteVerified: bool(raw['quote_verified']),
        status: (text(raw['status']) || 'pending'),
        reasonCode: text(raw['reason_code']),
        evidence: text(raw['evidence']),
        verifier: text(raw['verifier']),
        nliLabel: text(raw['nli_label']),
        nliConfidence: numeric(raw['nli_confidence']),
        nliMargin: numeric(raw['nli_margin']),
        modelHash: text(raw['model_hash']),
        slot: text(raw['slot']),
        value: text(raw['value']),
        singleValue: numeric(raw['single_value']),
        statementId: text(raw['statement_id']),
        source: text(raw['source']) || 'guard',
        revisionOf: text(raw['revision_of']),
        polarity: text(raw['polarity']) || 'positive',
        validFrom: text(raw['valid_from']),
        validTo: text(raw['valid_to']),
        attempts: numeric(raw['attempts']),
        lastError: text(raw['last_error']),
        nextAt: text(raw['next_at']),
        impressionId: text(raw['impression_id']),
        supersededBy: text(raw['superseded_by']),
        reviewedBy: text(raw['reviewed_by']),
        reviewedAt: text(raw['reviewed_at']),
        createdAt: text(raw['created_at']),
        updatedAt: text(raw['updated_at']),
        verifiedAt: text(raw['verified_at']),
    };
}
const SELECT = `SELECT id, who, person_id, claim, expr_json, quote, quotes, chat_id, quote_at, quote_verified,
  status, reason_code, evidence, verifier, nli_label, nli_confidence, nli_margin,
  model_hash, slot, value, polarity, single_value, statement_id, source, revision_of,
  valid_from, valid_to, attempts, last_error, next_at, impression_id,
  superseded_by, reviewed_by, reviewed_at, created_at, updated_at, verified_at
  FROM fact_claims`;
export function createFactClaimStore(db, options = {}) {
    const now = options.now ?? (() => new Date());
    const hasDb = db !== undefined;
    const findByEvidence = (input) => {
        if (!hasDb || input.quote === '' || input.chatId === '' || input.quoteAt === '')
            return undefined;
        const row = db.prepare(`${SELECT} WHERE who = ? AND chat_id = ? AND quote = ? AND quote_at = ? ORDER BY created_at LIMIT 1`).get(input.who, input.chatId, input.quote, input.quoteAt);
        return row === undefined ? undefined : rowOf(row);
    };
    const update = db === undefined ? undefined : db.prepare(`UPDATE fact_claims SET who = ?, person_id = ?, claim = ?, expr_json = ?, quote = ?, quotes = ?,
      chat_id = ?, quote_at = ?, quote_verified = ?, status = ?, reason_code = ?, evidence = ?, verifier = ?,
      nli_label = ?, nli_confidence = ?, nli_margin = ?, model_hash = ?, slot = ?, value = ?,
      polarity = ?, single_value = ?, statement_id = ?, source = ?, revision_of = ?,
      valid_from = ?, valid_to = ?, attempts = ?, last_error = ?, next_at = ?, updated_at = ?, verified_at = ?
      WHERE id = ?`);
    const activeSameAnswer = (seed, fields) => {
        if (!hasDb || seed.personId === '' || seed.slot === '' || seed.value.trim() === '')
            return undefined;
        const rows = db.prepare(`${SELECT} WHERE person_id = ? AND slot = ? AND value = ? AND polarity = ? AND status = 'active' AND id <> ?`).all(seed.personId, seed.slot, seed.value.trim(), fields.polarity, seed.id);
        const window = { from: seed.validFrom, to: seed.validTo };
        return rows.map(rowOf).find((row) => windowOverlap({ from: row.validFrom, to: row.validTo }, window));
    };
    const attachEvidence = (id, incoming) => {
        if (!hasDb || id === '')
            return undefined;
        const current = get(id);
        if (current === undefined)
            return undefined;
        const merged = mergeFactQuotes(current.quotes, incoming);
        db.prepare('UPDATE fact_claims SET quotes = ?, updated_at = ? WHERE id = ?')
            .run(JSON.stringify(merged), now().toISOString(), id);
        return { ...current, quotes: merged, updatedAt: now().toISOString() };
    };
    const insert = (seeds, options = {}) => {
        if (!hasDb || seeds.length === 0)
            return [];
        const stamp = now().toISOString();
        const fieldsOf = (seed) => ({
            statementId: seed.statementId !== undefined && seed.statementId !== ''
                ? seed.statementId
                : ((seed.chatId ?? '') === '' ? '' : `st:${seed.chatId}`),
            source: seed.source !== undefined && seed.source !== '' ? seed.source : 'guard',
            revisionOf: seed.revisionOf ?? '',
            singleValue: seed.singleValue ?? ((seed.slot ?? '') === '' ? 0 : (slotIsSingle(seed.slot ?? '') ? 1 : 0)),
            polarity: seed.polarity !== undefined && seed.polarity !== ''
                ? seed.polarity
                : ((seed.value ?? '').trim().startsWith('!') ? 'negative' : 'positive'),
        });
        const stmt = db.prepare(`INSERT INTO fact_claims (
        id, who, person_id, claim, expr_json, quote, quotes, chat_id, quote_at, quote_verified,
        status, reason_code, evidence, verifier, nli_label, nli_confidence, nli_margin,
        model_hash, slot, value, polarity, single_value, statement_id, source, revision_of,
        valid_from, valid_to, attempts, last_error, next_at, impression_id,
        superseded_by, reviewed_by, reviewed_at, created_at, updated_at, verified_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, '', '', '', ?, ?, ?)`);
        const out = [];
        for (const seed of seeds) {
            const fields = fieldsOf(seed);
            const quotes = seedQuotes(seed);
            const mergeInto = seed.status === 'active' ? activeSameAnswer(seed, fields) : undefined;
            if (mergeInto !== undefined) {
                const attached = attachEvidence(mergeInto.id, quotes) ?? mergeInto;
                event({
                    claimId: mergeInto.id,
                    actor: 'guard',
                    action: 'attach',
                    fromStatus: 'active',
                    toStatus: 'active',
                    reasonCode: 'same_answer',
                    note: `claim:${seed.id}`,
                });
                out.push(attached);
                continue;
            }
            const existing = options.dedupe === false
                ? undefined
                : findByEvidence({ who: seed.who, chatId: seed.chatId, quote: seed.quote, quoteAt: seed.quoteAt });
            if (existing !== undefined) {
                if (existing.status === 'active') {
                    const attached = attachEvidence(existing.id, quotes);
                    out.push(attached ?? existing);
                    continue;
                }
                update?.run(seed.who, seed.personId, seed.claim, seed.expr ?? '', seed.quote, JSON.stringify(quotes), seed.chatId, seed.quoteAt, seed.quoteVerified ? 1 : 0, seed.status, seed.reasonCode, seed.evidence, seed.verifier, seed.nliLabel, seed.nliConfidence, seed.nliMargin, seed.modelHash, seed.slot, seed.value, fields.polarity, fields.singleValue, fields.statementId, fields.source, fields.revisionOf, seed.validFrom, seed.validTo, seed.attempts, seed.lastError, seed.nextAt, stamp, seed.status === 'active' ? stamp : '', existing.id);
                out.push({
                    ...existing,
                    ...seed,
                    quotes,
                    id: existing.id,
                    impressionId: existing.impressionId,
                    createdAt: existing.createdAt,
                    updatedAt: stamp,
                    verifiedAt: seed.status === 'active' ? stamp : '',
                });
                continue;
            }
            stmt.run(seed.id, seed.who, seed.personId, seed.claim, seed.expr ?? '', seed.quote, JSON.stringify(quotes), seed.chatId, seed.quoteAt, seed.quoteVerified ? 1 : 0, seed.status, seed.reasonCode, seed.evidence, seed.verifier, seed.nliLabel, seed.nliConfidence, seed.nliMargin, seed.modelHash, seed.slot, seed.value, fields.polarity, fields.singleValue, fields.statementId, fields.source, fields.revisionOf, seed.validFrom, seed.validTo, seed.attempts, seed.lastError, seed.nextAt, stamp, stamp, seed.status === 'active' ? stamp : '');
            out.push({
                ...seed,
                quotes,
                singleValue: fields.singleValue,
                statementId: fields.statementId,
                source: fields.source,
                revisionOf: fields.revisionOf,
                polarity: fields.polarity,
                impressionId: '',
                supersededBy: '',
                reviewedBy: '',
                reviewedAt: '',
                createdAt: stamp,
                updatedAt: stamp,
                verifiedAt: seed.status === 'active' ? stamp : '',
            });
        }
        return out;
    };
    const pending = (limit, at = now()) => {
        if (!hasDb)
            return [];
        return db.prepare(`${SELECT} WHERE status = 'pending' AND next_at <= ? ORDER BY next_at LIMIT ?`)
            .all(at.toISOString(), Math.max(1, Math.min(50, limit)))
            .map(rowOf);
    };
    const get = (id) => {
        if (!hasDb || id === '')
            return undefined;
        const row = db.prepare(`${SELECT} WHERE id = ?`).get(id);
        return row === undefined ? undefined : rowOf(row);
    };
    const list = (filter) => {
        if (!hasDb)
            return [];
        const clauses = [];
        const params = [];
        if (filter.status !== undefined && filter.status !== '') {
            clauses.push('status = ?');
            params.push(filter.status);
        }
        if (filter.reason !== undefined && filter.reason !== '') {
            clauses.push('reason_code = ?');
            params.push(filter.reason);
        }
        const where = clauses.length === 0 ? '' : `WHERE ${clauses.join(' AND ')}`;
        const limit = Math.max(1, Math.min(300, filter.limit ?? 30));
        const offset = Math.max(0, filter.offset ?? 0);
        return db.prepare(`${SELECT} ${where} ORDER BY updated_at DESC, id DESC LIMIT ? OFFSET ?`)
            .all(...params, limit, offset).map(rowOf);
    };
    const counts = () => {
        const counts = { pending: 0, active: 0, rejected: 0, disputed: 0, superseded: 0, lastAt: '', byReason: {}, recent: [] };
        if (!hasDb)
            return counts;
        const rows = db.prepare('SELECT status, reason_code, COUNT(*) AS n FROM fact_claims GROUP BY status, reason_code')
            .all();
        for (const row of rows) {
            const status = text(row['status']);
            const reason = text(row['reason_code']);
            const n = numeric(row['n']);
            if (status === 'pending' || status === 'active' || status === 'rejected' || status === 'disputed' || status === 'superseded') {
                counts[status] += n;
            }
            if (reason !== '')
                counts.byReason[reason] = (counts.byReason[reason] ?? 0) + n;
        }
        const last = db.prepare('SELECT MAX(updated_at) AS last FROM fact_claims').get();
        counts.lastAt = text(last?.['last']);
        counts.recent = list({ limit: 8 });
        return counts;
    };
    const activesInSlot = (personId, slot, excludeId) => {
        if (!hasDb || personId === '' || slot === '' || excludeId === '')
            return [];
        const rows = db.prepare(`${SELECT} WHERE person_id = ? AND slot = ? AND status = 'active' AND id <> ?`)
            .all(personId, slot, excludeId);
        return rows.map(rowOf);
    };
    const mark = (id, patch) => {
        if (!hasDb || id === '')
            return false;
        const current = get(id);
        if (current === undefined)
            return false;
        const next = {
            ...current,
            ...patch,
            status: patch.status ?? current.status,
            personId: patch.personId ?? current.personId,
            reasonCode: patch.reasonCode ?? current.reasonCode,
            claim: patch.claim ?? current.claim,
            expr: patch.expr ?? current.expr,
            evidence: patch.evidence ?? current.evidence,
            verifier: patch.verifier ?? current.verifier,
            nliLabel: patch.nliLabel ?? current.nliLabel,
            nliConfidence: patch.nliConfidence ?? current.nliConfidence,
            nliMargin: patch.nliMargin ?? current.nliMargin,
            modelHash: patch.modelHash ?? current.modelHash,
            slot: patch.slot ?? current.slot,
            value: patch.value ?? current.value,
            singleValue: patch.singleValue ?? current.singleValue,
            statementId: patch.statementId ?? current.statementId,
            source: patch.source ?? current.source,
            revisionOf: patch.revisionOf ?? current.revisionOf,
            polarity: patch.polarity ?? current.polarity,
            validFrom: patch.validFrom ?? current.validFrom,
            validTo: patch.validTo ?? current.validTo,
            attempts: patch.attempts ?? current.attempts,
            lastError: patch.lastError ?? current.lastError,
            nextAt: patch.nextAt ?? current.nextAt,
            impressionId: patch.impressionId ?? current.impressionId,
            supersededBy: patch.supersededBy ?? current.supersededBy,
            reviewedBy: patch.reviewedBy ?? current.reviewedBy,
            reviewedAt: patch.reviewedAt ?? current.reviewedAt,
            verifiedAt: patch.verifiedAt ?? current.verifiedAt,
            quotes: patch.quotes === undefined ? current.quotes : mergeFactQuotes(current.quotes, patch.quotes),
        };
        const stamp = now().toISOString();
        db.prepare(`UPDATE fact_claims SET claim = ?, person_id = ?, status = ?, reason_code = ?, expr_json = ?, quotes = ?, evidence = ?, verifier = ?,
        nli_label = ?, nli_confidence = ?, nli_margin = ?, model_hash = ?, slot = ?, value = ?,
        polarity = ?, single_value = ?, statement_id = ?, source = ?, revision_of = ?,
        valid_from = ?, valid_to = ?,
        attempts = ?, last_error = ?, next_at = ?, impression_id = ?, superseded_by = ?,
        reviewed_by = ?, reviewed_at = ?, verified_at = ?, updated_at = ?
       WHERE id = ?`).run(next.claim, next.personId, next.status, next.reasonCode, next.expr, JSON.stringify(next.quotes), next.evidence, next.verifier, next.nliLabel, next.nliConfidence, next.nliMargin, next.modelHash, next.slot, next.value, next.polarity, next.singleValue, next.statementId, next.source, next.revisionOf, next.validFrom, next.validTo, next.attempts, next.lastError, next.nextAt, next.impressionId === '' ? null : next.impressionId, next.supersededBy, next.reviewedBy, next.reviewedAt, next.verifiedAt, stamp, id);
        return true;
    };
    const attach = (id, impressionId) => {
        if (!hasDb || id === '' || impressionId === '')
            return false;
        const stamp = now().toISOString();
        db.prepare("UPDATE fact_claims SET impression_id = ?, verified_at = COALESCE(NULLIF(verified_at, ''), ?), updated_at = ? WHERE id = ?")
            .run(impressionId, stamp, stamp, id);
        return true;
    };
    const event = (input) => {
        if (!hasDb || input.claimId === '')
            return;
        db.prepare('INSERT INTO fact_audit_events (claim_id, at, actor, action, from_status, to_status, reason_code, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(input.claimId, now().toISOString(), input.actor, input.action, input.fromStatus ?? '', input.toStatus ?? '', input.reasonCode ?? '', input.note ?? '');
    };
    const events = (id, limit = 20) => {
        if (!hasDb || id === '')
            return [];
        return db.prepare('SELECT at, actor, action, from_status, to_status, reason_code, note FROM fact_audit_events WHERE claim_id = ? ORDER BY id DESC LIMIT ?')
            .all(id, Math.max(1, Math.min(100, limit))).map((row) => ({
            at: text(row['at']),
            actor: text(row['actor']),
            action: text(row['action']),
            fromStatus: text(row['from_status']),
            toStatus: text(row['to_status']),
            reasonCode: text(row['reason_code']),
            note: text(row['note']),
        }));
    };
    const verify = () => {
        const problems = [];
        if (!hasDb)
            return ['fact_claims:no-db'];
        const rows = db.prepare("SELECT id, person_id, quote, expr_json, quote_verified, evidence, slot, value, statement_id FROM fact_claims WHERE status = 'active'")
            .all();
        for (const row of rows) {
            const id = text(row['id']);
            if (text(row['person_id']) === '') {
                problems.push(`fact_claims:active-person-missing:${id}`);
                continue;
            }
            if (text(row['slot']) === '' || text(row['value']) === '' || text(row['statement_id']) === '') {
                problems.push(`fact_claims:active-identity-missing:${id}`);
                continue;
            }
            if (!bool(row['quote_verified']) || text(row['evidence']) === '') {
                problems.push(`fact_claims:active-unverified:${id}`);
                continue;
            }
            const expr = parseFactExprJson(text(row['expr_json']));
            if (expr === undefined || !validateFactExpr(expr, text(row['quote'])).ok) {
                problems.push(`fact_claims:active-expr-invalid:${id}`);
            }
        }
        return problems;
    };
    return {
        insert, findByEvidence, pending, get, list, counts, activesInSlot, attachEvidence, mark, attach, event, events, verify,
        close: () => { },
    };
}
