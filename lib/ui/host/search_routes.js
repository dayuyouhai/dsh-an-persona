import { API_PREFIX, readJsonBody, sendJson } from './http.js';
import { searchSnapshot } from './snapshot.js';
export async function handleSearchWrites(req, res, path, deps) {
    if (path === `${API_PREFIX}/search/rebuild`) {
        void deps.search.rebuild();
        sendJson(res, 200, { ok: true, ...searchSnapshot(deps), note: '重建已开始，进度见检索状态。' });
        return true;
    }
    if (path === `${API_PREFIX}/search/rounds`) {
        const store = deps.searchRounds;
        if (store === undefined) {
            sendJson(res, 501, { ok: false, error: { code: 'rounds-unavailable', message: '检索轮次设置未接线' } });
            return true;
        }
        let body;
        try {
            body = await readJsonBody(req, 1024);
        }
        catch (error) {
            sendJson(res, 400, { ok: false, error: { code: 'bad-body', message: error instanceof Error ? error.message : String(error) } });
            return true;
        }
        const saved = store.save(body);
        if (!saved.ok) {
            sendJson(res, 400, { ok: false, error: { code: saved.error ?? 'search-rounds-failed' } });
            return true;
        }
        sendJson(res, 200, {
            ok: true,
            maxRounds: saved.settings?.maxRounds ?? null,
            evidenceMin: saved.settings?.evidenceMin ?? null,
            evidenceMax: saved.settings?.evidenceMax ?? null,
            objectRouter: saved.settings?.objectRouter ?? null,
        });
        return true;
    }
    if (path === `${API_PREFIX}/search/retired/activate`) {
        const activate = deps.modelAssets?.activatePrevious;
        if (activate === undefined) {
            sendJson(res, 501, { ok: false, error: { code: 'retired-activate-unavailable', message: '旧模型切换未接线' } });
            return true;
        }
        let body;
        try {
            body = await readJsonBody(req, 1024);
        }
        catch (error) {
            sendJson(res, 400, { ok: false, error: { code: 'bad-body', message: error instanceof Error ? error.message : String(error) } });
            return true;
        }
        const model = typeof body === 'object' && body !== null ? body['model'] : undefined;
        if (typeof model !== 'string' || model.trim() === '') {
            sendJson(res, 400, { ok: false, error: { code: 'bad-model', message: 'model 必须是非空字符串' } });
            return true;
        }
        const result = await activate(model);
        if (!result.ok) {
            sendJson(res, 409, { ok: false, error: { code: 'retired-activate-failed', message: result.error } });
            return true;
        }
        sendJson(res, 200, { ...result, ...searchSnapshot(deps) });
        return true;
    }
    if (path === `${API_PREFIX}/search/retired/delete`) {
        if (deps.search.deleteRetired === undefined) {
            sendJson(res, 501, { ok: false, error: { code: 'retired-unavailable', message: '旧索引删除未接线' } });
            return true;
        }
        try {
            const result = deps.search.deleteRetired();
            sendJson(res, 200, { ok: true, ...result, ...searchSnapshot(deps) });
        }
        catch (error) {
            sendJson(res, 500, {
                ok: false,
                error: { code: 'retired-delete-failed', message: error instanceof Error ? error.message : String(error) },
            });
        }
        return true;
    }
    if (path === `${API_PREFIX}/search`) {
        sendJson(res, 410, { ok: false, error: { code: 'gone', message: '检索已固定为自动档，面板只读' } });
        return true;
    }
    return false;
}
