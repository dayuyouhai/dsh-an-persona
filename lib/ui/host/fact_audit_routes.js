import { FACT_LABEL_DEFAULTS, cleanFactLabels, isFactLabelKey } from '../../memory/fact_labels.js';
import { handleCalibration } from './calibration_routes.js';
import { handleCardAudit } from './card_audit_routes.js';
import { API_PREFIX, readJsonBody, sendJson } from './http.js';
function guardMissing(res) {
    sendJson(res, 501, { ok: false, error: { code: 'fact-audit-unavailable', message: '事实闸未接线' } });
}
export function handleFactList(url, res, deps) {
    if (deps.facts === undefined) {
        sendJson(res, 501, { ok: false, error: { code: 'facts-unavailable', message: '事实台账未接线' } });
        return;
    }
    const person = (url.searchParams.get('person') ?? deps.people.ownerCard().who).trim();
    const history = url.searchParams.get('status') === 'history';
    sendJson(res, 200, { ok: true, person, facts: history ? deps.facts.history(person) : deps.facts.active(person) });
}
function reviewFailureText(code) {
    if (code === 'expr-missing')
        return '旧候选没有结构化事实表达式，不能确认；只能重审、打回或存疑';
    if (code === 'expr-invalid')
        return '事实表达式格式不合法，不能确认；只能重审、打回或存疑';
    if (code === 'slot-missing')
        return '候选缺少槽位或值，不能确认；只能重审、打回或存疑';
    if (code === 'not-found')
        return '没有这条事实候选，可能已被清理';
    if (code === 'quote-not-verified')
        return '原话没有逐字核对通过，不能确认';
    if (code === 'expr_evidence_outside_quote')
        return '证据不在原话里，不能确认';
    if (code === 'expr_object_not_in_evidence')
        return '结论里的对象不在证据里，不能确认';
    if (code === 'expr_polarity')
        return '肯定/否定方向与原话不一致，不能确认';
    if (code === 'expr_cue_missing')
        return '缺少原话里的线索词，不能确认';
    if (code === 'expr_modality')
        return '语气/模态与原话不一致，不能确认';
    if (code === 'expr_echo')
        return '这条只是把原话整句抄回来，不算事实，不能确认';
    if (code === 'fact_not_nominal')
        return '兜底事实只收名词性短语，整句回话不能确认';
    if (code === 'superseded')
        return '这条已被后来的事实接班，不能再确认；要恢复请重新整理';
    return `人工处置失败（${code === '' ? 'unknown' : code}）`;
}
export async function handleFactAudit(req, res, url, path, method, deps) {
    if (path === `${API_PREFIX}/fact-audit/calibration` || path.startsWith(`${API_PREFIX}/fact-audit/calibration/`)) {
        return handleCalibration(req, res, path, method, deps.calibration);
    }
    if (path === `${API_PREFIX}/fact-audit/cards` || path.startsWith(`${API_PREFIX}/fact-audit/cards/`)) {
        return handleCardAudit(req, res, url, path, method, deps.cardAudit);
    }
    if (path === `${API_PREFIX}/fact-audit/labels`) {
        if (deps.factLabels === undefined) {
            sendJson(res, 501, { ok: false, error: { code: 'fact-labels-unavailable', message: '事实检索标签未接线' } });
            return true;
        }
        if (method === 'GET') {
            sendJson(res, 200, { ok: true, defaults: FACT_LABEL_DEFAULTS, labels: deps.factLabels.learnedAll() });
            return true;
        }
        if (method !== 'POST') {
            sendJson(res, 405, { ok: false, error: { code: 'method-not-allowed', message: '只支持 GET/POST' } });
            return true;
        }
        let body;
        try {
            body = await readJsonBody(req, 4096);
        }
        catch {
            sendJson(res, 400, { ok: false, error: { code: 'bad-labels', message: '请求体不是有效 JSON 或超过 4KB' } });
            return true;
        }
        const record = typeof body === 'object' && body !== null && !Array.isArray(body) ? body : undefined;
        const key = record !== undefined && typeof record['key'] === 'string' ? record['key'] : '';
        const rawLabels = record?.['labels'];
        if (record === undefined || !isFactLabelKey(key) || !Array.isArray(rawLabels)) {
            sendJson(res, 400, { ok: false, error: { code: 'bad-labels', message: 'key 或 labels 不合法' } });
            return true;
        }
        const labels = cleanFactLabels(rawLabels);
        if (labels.length !== rawLabels.length) {
            sendJson(res, 400, { ok: false, error: { code: 'bad-labels', message: '标签需为 2–8 字、无空白标点且不重复' } });
            return true;
        }
        deps.factLabels.replace(key, labels);
        sendJson(res, 200, { ok: true, key, labels: deps.factLabels.labelsFor(key), learned: deps.factLabels.learned(key) });
        return true;
    }
    if (path === `${API_PREFIX}/fact-audit`) {
        if (deps.factGuard === undefined) {
            guardMissing(res);
            return true;
        }
        const rawLimit = Number.parseInt(url.searchParams.get('limit') ?? '60', 10);
        const limit = Number.isFinite(rawLimit) ? Math.min(300, Math.max(1, rawLimit)) : 60;
        const rawOffset = Number.parseInt(url.searchParams.get('offset') ?? '0', 10);
        const offset = Number.isFinite(rawOffset) ? Math.max(0, rawOffset) : 0;
        const status = url.searchParams.get('status') ?? undefined;
        const reason = url.searchParams.get('reason') ?? undefined;
        sendJson(res, 200, {
            ok: true,
            status: deps.factGuard.status(),
            claims: deps.factGuard.list({
                ...(status === undefined ? {} : { status }),
                ...(reason === undefined ? {} : { reason }),
                limit,
                offset,
            }),
        });
        return true;
    }
    if (path === `${API_PREFIX}/fact-audit/run` && method === 'POST') {
        if (deps.factGuard === undefined) {
            guardMissing(res);
            return true;
        }
        const result = await deps.factGuard.runNow();
        sendJson(res, 200, { ok: true, ...result, status: deps.factGuard.status() });
        return true;
    }
    if (!path.startsWith(`${API_PREFIX}/fact-audit/`))
        return false;
    if (deps.factGuard === undefined) {
        guardMissing(res);
        return true;
    }
    let rest = '';
    try {
        rest = decodeURIComponent(path.slice(`${API_PREFIX}/fact-audit/`.length));
    }
    catch {
        sendJson(res, 400, { ok: false, error: { code: 'bad-claim-id', message: 'claim id 无法解码' } });
        return true;
    }
    if (method === 'GET') {
        const claim = rest === '' ? undefined : deps.factGuard.get(rest);
        if (claim === undefined) {
            sendJson(res, 404, { ok: false, error: { code: 'claim-not-found', message: '没有这条事实候选' } });
            return true;
        }
        sendJson(res, 200, { ok: true, claim, events: deps.factGuard.events(rest) });
        return true;
    }
    if (method === 'POST') {
        const match = /^([^/]+)\/(recheck|confirm|reject|dispute)$/.exec(rest);
        if (match === null) {
            sendJson(res, 404, { ok: false, error: { code: 'not-found', message: '没有这个事实闸动作' } });
            return true;
        }
        const id = match[1] ?? '';
        const action = match[2];
        const result = await deps.factGuard.reviewClaim(id, action);
        if (!result.ok) {
            sendJson(res, 400, { ok: false, error: { code: 'fact-review-failed', message: reviewFailureText(result.error ?? '') } });
            return true;
        }
        sendJson(res, 200, { ok: true, status: deps.factGuard.status(), claim: deps.factGuard.get(id) });
        return true;
    }
    sendJson(res, 405, { ok: false, error: { code: 'method-not-allowed', message: '只支持 GET/POST' } });
    return true;
}
