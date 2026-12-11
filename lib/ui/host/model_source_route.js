import { deleteApiSource, listApiSources, reProbeApiSource, saveApiSource, setApiKey } from '../../memory/api_source.js';
import { readDshProviders } from '../../memory/dsh_providers.js';
import { modelStateDir } from '../../memory/model_paths.js';
import { API_PREFIX, readJsonBody, sendJson } from './http.js';
let stateDirOverride;
export function setModelSourceStateDir(dir) {
    stateDirOverride = dir;
}
const stateDirOf = () => stateDirOverride ?? modelStateDir();
let dshHomeOverride;
export function setModelSourceDshHome(dir) {
    dshHomeOverride = dir;
}
export async function handleModelSource(req, res, path, deps) {
    const asRecord = (value) => typeof value === 'object' && value !== null ? value : {};
    const readSmall = async (limit) => {
        try {
            return asRecord(await readJsonBody(req, limit));
        }
        catch (error) {
            sendJson(res, 400, { ok: false, error: { code: 'bad-body', message: error instanceof Error ? error.message : String(error) } });
            return undefined;
        }
    };
    if (path === `${API_PREFIX}/model/sources` && req.method === 'GET') {
        const search = deps.search;
        if (search.listSources === undefined || search.activeSourceId === undefined) {
            sendJson(res, 501, { ok: false, error: { code: 'sources-unavailable', message: '向量来源未接线' } });
            return true;
        }
        const status = search.status();
        sendJson(res, 200, {
            ok: true,
            active: status.source ?? { sourceId: search.activeSourceId() },
            sources: search.listSources(),
        });
        return true;
    }
    if (path === `${API_PREFIX}/model/select`) {
        const body = await readSmall(1024);
        if (body === undefined)
            return true;
        const sourceId = typeof body['sourceId'] === 'string' ? body['sourceId'].trim() : '';
        if (sourceId === '') {
            sendJson(res, 400, { ok: false, error: { code: 'source-id-required', message: '需要 sourceId' } });
            return true;
        }
        const selectSource = deps.search.selectSource;
        if (selectSource === undefined) {
            sendJson(res, 400, { ok: false, error: { code: 'select-unsupported', message: '当前接线不支持切换来源' } });
            return true;
        }
        const result = await selectSource(sourceId, {
            confirmRebuild: body['confirmRebuild'] === true,
            confirmExternal: body['confirmExternal'] === true,
        });
        if (!result.ok) {
            const code = result.error === 'confirm-external' || result.error === 'index-rebuild-required' || result.error.startsWith('API 来源') || result.error.startsWith('发布物') || result.error.startsWith('尚未上传')
                ? 409
                : 400;
            sendJson(res, code, { ok: false, error: { code: result.error, message: result.error } });
            return true;
        }
        sendJson(res, 200, { ok: true, switched: result.switched, rebuilt: result.rebuilt, source: deps.search.status().source });
        return true;
    }
    if (path === `${API_PREFIX}/model/prune-old-indexes`) {
        if (deps.search.pruneOldIndexes === undefined) {
            sendJson(res, 501, { ok: false, error: { code: 'prune-unavailable', message: '旧索引清理未接线' } });
            return true;
        }
        const result = await deps.search.pruneOldIndexes();
        deps.dbMaintenance?.().refresh?.();
        if (!result.ok) {
            sendJson(res, 500, {
                ok: false,
                error: { code: 'prune-failed', message: result.error ?? '删除没完成' },
                removed: result.removed,
                scopes: result.scopes,
            });
            return true;
        }
        sendJson(res, 200, { ok: true, removed: result.removed, scopes: result.scopes });
        return true;
    }
    const dshModels = async () => {
        const fromConfig = readDshProviders(dshHomeOverride);
        const byId = new Map(fromConfig.map((one) => [one.id, one]));
        const out = [];
        try {
            const catalog = await deps.modelCatalog();
            for (const group of catalog.groups) {
                const conf = byId.get(group.id);
                const baseUrl = conf?.baseUrl ?? group.baseUrl;
                const apiKeyEnv = conf?.apiKeyEnv ?? group.apiKeyEnv;
                for (const model of group.models) {
                    out.push({
                        provider: group.id,
                        providerName: conf?.displayName ?? group.name,
                        ...(baseUrl === undefined ? {} : { baseUrl }),
                        ...(apiKeyEnv === undefined ? {} : { apiKeyEnv }),
                        model: model.id,
                        name: model.name,
                        ...(model.description === undefined ? {} : { description: model.description }),
                    });
                }
            }
        }
        catch {
        }
        if (out.length > 0)
            return out;
        return fromConfig.flatMap((one) => one.models.map((model) => ({
            provider: one.id,
            providerName: one.displayName ?? one.id,
            ...(one.baseUrl === undefined ? {} : { baseUrl: one.baseUrl }),
            ...(one.apiKeyEnv === undefined ? {} : { apiKeyEnv: one.apiKeyEnv }),
            model,
            name: model,
        })));
    };
    if (path === `${API_PREFIX}/model/api-sources` && req.method === 'GET') {
        sendJson(res, 200, { ok: true, sources: listApiSources(stateDirOf()), models: await dshModels() });
        return true;
    }
    if (path === `${API_PREFIX}/model/api-sources` && req.method === 'POST') {
        const body = await readSmall(4 * 1024);
        if (body === undefined)
            return true;
        const name = typeof body['name'] === 'string' ? body['name'].trim() : '';
        const baseUrl = typeof body['baseUrl'] === 'string' ? body['baseUrl'].trim() : '';
        const model = typeof body['model'] === 'string' ? body['model'].trim() : '';
        const apiKeyEnv = typeof body['apiKeyEnv'] === 'string' ? body['apiKeyEnv'].trim() : '';
        if (name === '' || model === '') {
            sendJson(res, 400, { ok: false, error: { code: 'api-fields-required', message: '需要模型名（名称由模型名兜底）' } });
            return true;
        }
        if (baseUrl === '') {
            sendJson(res, 400, { ok: false, error: { code: 'missing-base-url', message: '这个 provider 在 DSH 里没有接口地址：先在 DSH 的模型配置里补上 baseURL' } });
            return true;
        }
        if (!/^https?:\/\//u.test(baseUrl)) {
            sendJson(res, 400, { ok: false, error: { code: 'bad-base-url', message: 'baseUrl 必须是 http(s) 地址' } });
            return true;
        }
        const saved = await saveApiSource(stateDirOf(), {
            name,
            baseUrl,
            model,
            ...(apiKeyEnv === '' ? {} : { apiKeyEnv }),
            ...(typeof body['key'] === 'string' ? { key: body['key'] } : {}),
        });
        sendJson(res, 200, { ok: true, source: saved, sources: listApiSources(stateDirOf()) });
        return true;
    }
    if (path === `${API_PREFIX}/model/api-sources/probe`) {
        const body = await readSmall(1024);
        if (body === undefined)
            return true;
        const slug = typeof body['slug'] === 'string' ? body['slug'].trim() : '';
        const probed = slug === '' ? undefined : await reProbeApiSource(stateDirOf(), slug);
        if (probed === undefined) {
            sendJson(res, 404, { ok: false, error: { code: 'api-source-not-found', message: `API 来源 ${slug} 不存在` } });
            return true;
        }
        sendJson(res, 200, { ok: true, source: probed });
        return true;
    }
    if (path === `${API_PREFIX}/model/api-sources/delete`) {
        const body = await readSmall(1024);
        if (body === undefined)
            return true;
        const slug = typeof body['slug'] === 'string' ? body['slug'].trim() : '';
        if (!deleteApiSource(stateDirOf(), slug)) {
            sendJson(res, 404, { ok: false, error: { code: 'api-source-not-found', message: `API 来源 ${slug} 不存在` } });
            return true;
        }
        sendJson(res, 200, { ok: true, sources: listApiSources(stateDirOf()) });
        return true;
    }
    if (path === `${API_PREFIX}/model/api-sources/key`) {
        const body = await readSmall(4 * 1024);
        if (body === undefined)
            return true;
        const slug = typeof body['slug'] === 'string' ? body['slug'].trim() : '';
        const key = typeof body['key'] === 'string' ? body['key'] : '';
        if (slug === '') {
            sendJson(res, 400, { ok: false, error: { code: 'slug-required' } });
            return true;
        }
        setApiKey(stateDirOf(), slug, key);
        sendJson(res, 200, { ok: true, hasKey: key !== '' });
        return true;
    }
    return false;
}
