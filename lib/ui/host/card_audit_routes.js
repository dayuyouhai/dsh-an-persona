import { API_PREFIX, readJsonBody, sendJson } from './http.js';
import { buildClaimCards, buildSelfCards } from '../../memory/answer_card.js';
import { FACT_SLOT_LABELS, SELF_FACT_KEYS } from '../../memory/fact_labels.js';
import { OWNER_PERSON } from '../../core/scope.js';
const BASE = `${API_PREFIX}/fact-audit/cards`;
function bodyRecord(raw) {
    return typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? raw : {};
}
const EMPTY_REPAIR = { running: false, scanned: 0, repaired: 0, unresolved: 0, lastAt: '' };
const EMPTY_BACKFILL = {
    status: 'idle', processed: 0, total: 0, percent: 0, candidates: 0, cards: 0, skipped: 0,
    cursorAt: '', lastBatchAt: '', lastError: '',
};
function pendingOf(deps) {
    if (deps.factGuard === undefined)
        return [];
    const rows = [
        ...deps.factGuard.list({ status: 'pending', limit: 30 }),
        ...deps.factGuard.list({ status: 'disputed', limit: 20 }),
    ];
    return rows.slice(0, 50).map((row) => ({
        id: row.id,
        slot: row.slot,
        value: row.value,
        claim: row.claim,
        quote: row.quote,
        updatedAt: row.updatedAt,
        status: row.status,
    }));
}
export async function handleCardAudit(req, res, url, path, method, deps) {
    if (path !== BASE && !path.startsWith(`${BASE}/`))
        return false;
    if (deps === undefined) {
        sendJson(res, 501, { ok: false, error: { code: 'card-audit-unavailable', message: '答案卡未接线' } });
        return true;
    }
    if (path === BASE && method === 'GET') {
        const rawLimit = Number.parseInt(url.searchParams.get('limit') ?? '200', 10);
        const limit = Number.isFinite(rawLimit) ? Math.min(200, Math.max(1, rawLimit)) : 200;
        const current = Object.fromEntries(Object.values(deps.subjective.current()).map((item) => [item.key, {
                value: item.value, at: item.at, ...(item.label === undefined ? {} : { label: item.label }),
                ...(item.source === undefined ? {} : { source: item.source }),
                ...(item.basedOn === undefined ? {} : { basedOn: item.basedOn }),
            }]));
        const labeler = deps.labelsFor;
        const selfCards = buildSelfCards(current, labeler, deps.chatById);
        const claims = deps.facts?.active(OWNER_PERSON) ?? [];
        const claimCards = buildClaimCards(claims, labeler, deps.chatById);
        const cards = [...selfCards, ...claimCards]
            .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt) || left.id.localeCompare(right.id))
            .slice(0, limit);
        const coveredSelf = new Set(selfCards.map((card) => card.key));
        const coveredSlots = [...new Set(claimCards.map((card) => card.slot))];
        const repair = deps.cardRepair?.status() ?? EMPTY_REPAIR;
        const backfill = deps.cardBackfill?.status() ?? EMPTY_BACKFILL;
        sendJson(res, 200, {
            ok: true,
            cards,
            pending: pendingOf(deps),
            repair: {
                running: repair.running,
                scanned: repair.scanned,
                repaired: repair.repaired,
                unresolved: repair.unresolved,
                lastAt: repair.lastAt ?? '',
            },
            backfill: {
                status: backfill.status,
                processed: backfill.processed,
                total: backfill.total ?? 0,
                percent: backfill.percent ?? 0,
                candidates: backfill.candidates,
                cards: backfill.cards,
                skipped: backfill.skipped ?? 0,
                cursorAt: backfill.cursorAt,
                lastBatchAt: backfill.lastBatchAt ?? '',
                lastError: backfill.lastError ?? '',
            },
            coverage: {
                selfKeys: SELF_FACT_KEYS.filter((key) => coveredSelf.has(key)),
                emptySelfKeys: SELF_FACT_KEYS.filter((key) => !coveredSelf.has(key)),
                coveredSlots,
                emptySlots: Object.keys(FACT_SLOT_LABELS).filter((slot) => !coveredSlots.includes(slot)),
            },
        });
        return true;
    }
    if (path === `${BASE}/repair` && method === 'POST') {
        if (deps.cardRepair === undefined) {
            sendJson(res, 501, { ok: false, error: { code: 'card-repair-unavailable', message: '答案卡修补未接线' } });
            return true;
        }
        if (deps.cardRepair.status().running) {
            sendJson(res, 409, { ok: false, error: { code: 'busy', message: '答案卡修补正在运行' } });
            return true;
        }
        void deps.cardRepair.run();
        sendJson(res, 200, { ok: true, repair: deps.cardRepair.status() });
        return true;
    }
    if (path === `${BASE}/backfill` && method === 'POST') {
        if (deps.cardBackfill === undefined) {
            sendJson(res, 501, { ok: false, error: { code: 'card-backfill-unavailable', message: '答案卡补全未接线' } });
            return true;
        }
        const body = bodyRecord(await readJsonBody(req, 4096));
        const action = body['action'];
        if (action !== 'start' && action !== 'pause' && action !== 'resume' && action !== 'reset') {
            sendJson(res, 400, { ok: false, error: { code: 'bad-action', message: 'action 必须是 start/pause/resume/reset' } });
            return true;
        }
        if (deps.cardBackfill.status().status === 'running' && action !== 'pause') {
            sendJson(res, 409, { ok: false, error: { code: 'busy', message: '答案卡补全正在运行' } });
            return true;
        }
        if (action === 'start' || action === 'resume')
            void deps.cardBackfill.run();
        else if (action === 'pause')
            deps.cardBackfill.pause();
        else {
            deps.cardBackfill.reset();
            void deps.cardBackfill.run();
        }
        sendJson(res, 200, { ok: true, backfill: deps.cardBackfill.status() });
        return true;
    }
    sendJson(res, 405, { ok: false, error: { code: 'method-not-allowed', message: '答案卡支持 GET 列表、POST repair/backfill' } });
    return true;
}
