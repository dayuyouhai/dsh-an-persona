import { API_PREFIX, readJsonBody, sendJson } from './http.js';
function asRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
        ? value
        : {};
}
export async function handleControlWrite(path, req, res, deps) {
    const isInvoke = path === `${API_PREFIX}/control/invoke`;
    const isPatch = path === `${API_PREFIX}/control/patch`;
    const isModuleOrder = path === `${API_PREFIX}/control/modules/order`;
    const isPromptOrder = path === `${API_PREFIX}/control/prompt/order`;
    const isPromptOrders = path === `${API_PREFIX}/control/prompt/orders`;
    const isPromptToggle = path === `${API_PREFIX}/control/prompt/toggle`;
    const isPromptText = path === `${API_PREFIX}/control/prompt/text`;
    const isPromptTextReset = path === `${API_PREFIX}/control/prompt/reset-text`;
    const isPromptReset = path === `${API_PREFIX}/control/prompt/reset`;
    const isDiaryRepair = path === `${API_PREFIX}/control/diary/repair`;
    if (!isInvoke && !isPatch && !isModuleOrder && !isPromptOrder && !isPromptOrders && !isPromptToggle && !isPromptText && !isPromptTextReset && !isPromptReset && !isDiaryRepair)
        return false;
    if (deps.control === undefined) {
        sendJson(res, 503, { ok: false, error: { code: 'control-unavailable' } });
        return true;
    }
    let body;
    try {
        body = asRecord(await readJsonBody(req, 32 * 1024));
    }
    catch (error) {
        sendJson(res, 400, {
            ok: false,
            error: { code: 'bad-body', message: error instanceof Error ? error.message : String(error) },
        });
        return true;
    }
    const id = typeof body['id'] === 'string' ? body['id'].trim() : '';
    if (isDiaryRepair) {
        const date = typeof body['date'] === 'string' ? body['date'].trim() : '';
        if (date === '') {
            sendJson(res, 400, { ok: false, error: { code: 'date-required' } });
            return true;
        }
        const result = await deps.control.repairDiary(date);
        sendJson(res, result.ok ? 200 : 400, {
            ok: result.ok,
            ...(result.ok ? {} : { error: { code: result.reason ?? 'diary-repair-failed' } }),
            date: result.date,
        });
        return true;
    }
    if (isModuleOrder) {
        const raw = body['order'];
        const values = Array.isArray(raw)
            ? raw
            : typeof raw === 'string'
                ? raw.split(',').map((item) => item.trim()).filter((item) => item !== '')
                : [];
        const order = values.filter((item) => typeof item === 'string');
        const result = deps.control.setModuleOrder(order);
        sendJson(res, result.ok ? 200 : 400, {
            ok: result.ok,
            ...(result.ok ? { restartRequired: true } : { error: { code: result.error ?? 'module-order-failed' } }),
        });
        return true;
    }
    if (isPromptText || isPromptTextReset) {
        if (id === '') {
            sendJson(res, 400, { ok: false, error: { code: 'empty-id' } });
            return true;
        }
        if (isPromptTextReset) {
            const result = deps.control.resetPromptText(id);
            sendJson(res, result.ok ? 200 : 400, {
                ok: result.ok,
                ...(result.ok ? { applied: true } : { error: { code: result.error } }),
                id,
            });
            return true;
        }
        if (typeof body['text'] !== 'string') {
            sendJson(res, 400, { ok: false, error: { code: 'text-required' } });
            return true;
        }
        const result = deps.control.setPromptText(id, body['text']);
        sendJson(res, result.ok ? 200 : 400, {
            ok: result.ok,
            ...(result.ok ? { applied: true } : { error: { code: result.error } }),
            id,
        });
        return true;
    }
    if (isPromptOrders) {
        const phase = body['phase'];
        if (phase !== 'system' && phase !== 'user') {
            sendJson(res, 400, { ok: false, error: { code: 'bad-phase' } });
            return true;
        }
        const rawRows = (() => {
            if (body['rows'] === undefined)
                return undefined;
            if (typeof body['rows'] !== 'string')
                return body['rows'];
            try {
                return JSON.parse(body['rows']);
            }
            catch {
                return undefined;
            }
        })();
        if (!Array.isArray(rawRows) || rawRows.length === 0) {
            sendJson(res, 400, { ok: false, error: { code: 'rows-required' } });
            return true;
        }
        const rows = [];
        for (const item of rawRows) {
            const row = asRecord(item);
            const rowId = typeof row['id'] === 'string' ? row['id'].trim() : '';
            const rowOrder = typeof row['order'] === 'number' ? row['order'] : Number(row['order']);
            if (rowId === '' || !Number.isFinite(rowOrder)) {
                sendJson(res, 400, { ok: false, error: { code: 'bad-rows' } });
                return true;
            }
            rows.push({ id: rowId, order: rowOrder });
        }
        const result = deps.control.setPromptOrders(phase, rows);
        sendJson(res, result.ok ? 200 : 400, {
            ok: result.ok,
            ...(result.ok ? { applied: true, count: rows.length } : { error: { code: result.error } }),
            phase,
        });
        return true;
    }
    if (isPromptOrder || isPromptToggle || isPromptReset) {
        const phase = body['phase'];
        if (isPromptOrder || isPromptReset) {
            if (phase !== 'system' && phase !== 'user') {
                sendJson(res, 400, { ok: false, error: { code: 'bad-phase' } });
                return true;
            }
        }
        const promptPhase = phase === 'system' ? 'system' : phase === 'user' ? 'user' : undefined;
        if (isPromptOrder) {
            if (id === '') {
                sendJson(res, 400, { ok: false, error: { code: 'empty-id' } });
                return true;
            }
            const rawOrder = typeof body['order'] === 'number' ? body['order'] : Number(body['order']);
            if (promptPhase === undefined || !Number.isFinite(rawOrder)) {
                sendJson(res, 400, { ok: false, error: { code: promptPhase === undefined ? 'bad-phase' : 'bad-order' } });
                return true;
            }
            const result = deps.control.setPromptOrder(promptPhase, id, rawOrder);
            sendJson(res, result.ok ? 200 : 400, {
                ok: result.ok,
                ...(result.ok ? { applied: true } : { error: { code: result.error } }),
                id,
            });
            return true;
        }
        if (isPromptToggle) {
            if (id === '' || typeof body['enabled'] !== 'boolean') {
                sendJson(res, 400, { ok: false, error: { code: 'bad-toggle' } });
                return true;
            }
            const result = deps.control.setPromptEnabled(id, body['enabled']);
            sendJson(res, result.ok ? 200 : 400, {
                ok: result.ok,
                ...(result.ok ? { applied: true } : { error: { code: result.error } }),
                id,
            });
            return true;
        }
        if (promptPhase === undefined) {
            sendJson(res, 400, { ok: false, error: { code: 'bad-phase' } });
            return true;
        }
        const result = deps.control.resetPrompt(promptPhase);
        sendJson(res, result.ok ? 200 : 400, {
            ok: result.ok,
            ...(result.ok ? { applied: true } : { error: { code: result.error } }),
            phase,
        });
        return true;
    }
    if (id === '') {
        sendJson(res, 400, { ok: false, error: { code: 'empty-id' } });
        return true;
    }
    if (isInvoke) {
        const result = await deps.control.invoke(id);
        sendJson(res, result.ok ? 200 : 400, {
            ok: result.ok,
            ...(result.ok ? {} : { error: { code: result.reason ?? 'invoke-failed' } }),
            id,
        });
        return true;
    }
    if (isPatch && body['module'] === true) {
        if (typeof body['enabled'] !== 'boolean') {
            sendJson(res, 400, { ok: false, error: { code: 'enabled-required' } });
            return true;
        }
        const result = deps.control.setModuleEnabled(id, body['enabled'], body['cascade'] === true ? { cascade: true } : undefined);
        sendJson(res, result.ok ? 200 : 409, {
            ok: result.ok,
            ...(result.ok
                ? result.restartRequired === true ? { restartRequired: true } : {}
                : {
                    error: {
                        code: result.error ?? 'module-patch-failed',
                        ...(result.missing === undefined ? {} : { missing: result.missing }),
                        ...(result.dependents === undefined ? {} : { dependents: result.dependents }),
                    },
                }),
            id,
        });
        return true;
    }
    if (typeof body['enabled'] !== 'boolean') {
        sendJson(res, 400, { ok: false, error: { code: 'enabled-required' } });
        return true;
    }
    const result = deps.control.setEnabled(id, body['enabled']);
    sendJson(res, result.ok ? 200 : 400, {
        ok: result.ok,
        ...(result.ok ? {} : { error: { code: result.error ?? 'patch-failed' } }),
        id,
    });
    return true;
}
