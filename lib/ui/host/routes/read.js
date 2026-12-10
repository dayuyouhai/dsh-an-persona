import { CONTEXT_LIMITS } from '../../../memory/context_window.js';
import { attachmentUrl } from '../../../core/attachment.js';
import { ATLAS_ASSET_PATHS, handleAtlas } from '../atlas.js';
import { handleDbRead } from '../db_routes.js';
import { capabilitiesView } from '../capabilities_view.js';
import { handleSubpluginRead } from '../subplugin_routes.js';
import { API_PREFIX, readLimit, sendJson } from '../http.js';
import { runDoctor } from '../doctor.js';
import { handleModelKinds } from '../model_download_route.js';
import { handleModelSource } from '../model_source_route.js';
import { catalogSnapshot, personaSettingsSnapshot, searchSnapshot, wakeSettingsSnapshot } from '../snapshot.js';
import { handleFactList } from '../fact_audit_routes.js';
import { handleLifeRead } from '../life_routes.js';
import { updateNotesRead, updateRead } from '../update_routes.js';
import { kindOfUrl, recentTrace } from '../trace_view.js';
export function createReadRoutes(deps, atlasCache) {
    const routes = [];
    const add = (id, owner, path, handler) => {
        routes.push({ id, owner, method: 'GET', path, handler });
    };
    add('kernel.trace', 'kernel', `${API_PREFIX}/trace`, (_req, res, ctx) => {
        sendJson(res, 200, { ok: true, ...recentTrace(deps, readLimit(ctx.url, 50), kindOfUrl(ctx.url.searchParams.get('kind'))) });
        return true;
    });
    add('ops.doctor', 'ops', `${API_PREFIX}/doctor`, (_req, res) => {
        const checks = runDoctor(deps);
        const badCount = checks.filter((check) => check.level === 'bad').length;
        const warnCount = checks.filter((check) => check.level === 'warn').length;
        sendJson(res, 200, {
            ok: true,
            checks,
            allOk: badCount === 0 && warnCount === 0,
            badCount,
            warnCount,
            checkedAt: new Date().toISOString(),
        });
        return true;
    });
    add('ops.update', 'ops', `${API_PREFIX}/update`, updateRead(deps));
    add('ops.updateNotes', 'ops', `${API_PREFIX}/update/notes`, updateNotesRead(deps));
    add('kernel.dock.history', 'kernel', `${API_PREFIX}/dock/history`, (_req, res, ctx) => {
        const rawLimit = Number.parseInt(ctx.url.searchParams.get('limit') ?? '30', 10);
        const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, rawLimit)) : 30;
        const before = ctx.url.searchParams.get('before') ?? undefined;
        const after = ctx.url.searchParams.get('after');
        const page = deps.chat.page(after === null || after === '' ? (before === undefined ? { limit } : { limit, before }) : { limit, after });
        const messages = page.messages.map((message) => (message.attachments === undefined
            ? message
            : {
                ...message,
                attachments: message.attachments.map((attachment) => ({
                    ...attachment,
                    url: attachmentUrl(attachment.id),
                })),
            }));
        sendJson(res, 200, { ok: true, messages, hasMore: page.hasMore });
        return true;
    });
    add('tools.capabilities', 'tools', `${API_PREFIX}/capabilities`, async (_req, res) => {
        sendJson(res, 200, await capabilitiesView(deps));
        return true;
    });
    add('tools.vision', 'tools', `${API_PREFIX}/vision`, (_req, res) => {
        sendJson(res, 200, { ok: true, ...deps.visionSettings.current() });
        return true;
    });
    add('kernel.model', 'kernel', `${API_PREFIX}/model`, async (_req, res) => {
        const capabilities = await deps.capabilities?.();
        sendJson(res, 200, {
            ok: true,
            ...deps.modelSettings.current(), ...(deps.factAudit === undefined ? {} : { factCheckStatus: deps.factAudit.status() }),
            ...(capabilities === undefined ? {} : { capabilities }),
            catalog: await deps.modelCatalog(),
        });
        return true;
    });
    add('kernel.model.assets', 'kernel', `${API_PREFIX}/model/assets`, async (req, res, ctx) => {
        await handleModelKinds(req, res, ctx.path, deps);
        return true;
    });
    add('tools.model.sources', 'tools', `${API_PREFIX}/model/sources`, async (req, res, ctx) => {
        await handleModelSource(req, res, ctx.path, deps);
        return true;
    });
    add('tools.model.api-sources', 'tools', `${API_PREFIX}/model/api-sources`, async (req, res, ctx) => {
        await handleModelSource(req, res, ctx.path, deps);
        return true;
    });
    add('kernel.atlas.data', 'kernel', `${API_PREFIX}/atlas/data`, (req, res) => {
        atlasCache.handle(req, res);
        return true;
    });
    for (const [index, rel] of ATLAS_ASSET_PATHS.entries()) {
        add(`kernel.atlas.${index}`, 'kernel', `${API_PREFIX}/${rel}`, (req, res) => {
            handleAtlas(req, res);
            return true;
        });
    }
    add('kernel.atlas.look', 'kernel', `${API_PREFIX}/atlas/look`, (_req, res) => {
        const raw = deps.settingsStore.read('look');
        const look = typeof raw === 'object' && raw !== null ? raw : null;
        sendJson(res, 200, { ok: true, look });
        return true;
    });
    add('ops.data-dir.browse', 'ops', `${API_PREFIX}/data-dir/browse`, (_req, res, ctx) => {
        const result = deps.dataDirSettings.browse(ctx.url.searchParams.get('path'));
        if (!result.ok) {
            sendJson(res, result.error === 'not-found' ? 404 : 400, {
                ok: false,
                error: { code: result.error === 'bad-path' ? 'relative-path' : result.error },
            });
            return true;
        }
        sendJson(res, 200, { ok: true, ...result.listing });
        return true;
    });
    add('ops.data-dir', 'ops', `${API_PREFIX}/data-dir`, (_req, res, ctx) => {
        const probePath = ctx.url.searchParams.get('path');
        const payload = { ok: true, dataDir: deps.dataDirSettings.view() };
        if (probePath !== null)
            payload['probe'] = deps.dataDirSettings.probe(probePath);
        sendJson(res, 200, payload);
        return true;
    });
    add('kernel.config', 'kernel', `${API_PREFIX}/config`, (_req, res) => {
        sendJson(res, 200, {
            ok: true,
            version: deps.version,
            startedAt: deps.startedAt,
            dataDir: deps.dataDir,
            schemaLoaded: deps.schemaLoaded,
            config: deps.config,
        });
        return true;
    });
    add('persona.persona', 'persona', `${API_PREFIX}/persona`, (_req, res) => {
        sendJson(res, 200, { ok: true, ...personaSettingsSnapshot(deps) });
        return true;
    });
    add('persona.catalog', 'persona', `${API_PREFIX}/catalog`, (_req, res) => {
        sendJson(res, 200, { ok: true, ...catalogSnapshot() });
        return true;
    });
    add('initiative.wake', 'initiative', `${API_PREFIX}/wake`, (_req, res) => {
        sendJson(res, 200, { ok: true, ...wakeSettingsSnapshot(deps) });
        return true;
    });
    add('initiative.life', 'initiative', `${API_PREFIX}/life`, (_req, res) => {
        handleLifeRead(res, deps);
        return true;
    });
    add('ops.backup', 'ops', `${API_PREFIX}/backup`, (_req, res) => {
        sendJson(res, 200, { ok: true, backup: deps.backup.view() });
        return true;
    });
    add('memory.search', 'memory', `${API_PREFIX}/search`, (_req, res) => {
        sendJson(res, 200, { ok: true, ...searchSnapshot(deps) });
        return true;
    });
    add('persona.aliases', 'persona', `${API_PREFIX}/aliases`, (_req, res) => {
        sendJson(res, 200, { ok: true, aliases: deps.aliases.all(), observed: deps.accounts.list(), canonical: deps.people.ownerCard().who });
        return true;
    });
    add('memory.memory', 'memory', `${API_PREFIX}/memory`, (_req, res, ctx) => {
        const page = (name) => Math.max(0, Number.parseInt(ctx.url.searchParams.get(name) ?? '0', 10) || 0);
        sendJson(res, 200, { ok: true, memory: deps.memory(page('chatPage'), page('diaryPage'), page('sessionPage'), page('dayPage')), pipeline: deps.pipeline() });
        return true;
    });
    add('kernel.debug', 'kernel', `${API_PREFIX}/debug`, (_req, res) => {
        sendJson(res, 200, { ok: true, ...deps.debug.status() });
        return true;
    });
    add('kernel.debug.log', 'kernel', `${API_PREFIX}/debug/log`, (_req, res, ctx) => {
        const raw = ctx.url.searchParams.get('limit');
        const limit = Math.max(1, Math.min(200, Number.parseInt(raw ?? '20', 10) || 20));
        sendJson(res, 200, { ok: true, entries: deps.debug.recent(limit) });
        return true;
    });
    add('memory.context', 'memory', `${API_PREFIX}/context`, (_req, res) => {
        sendJson(res, 200, {
            ok: true,
            window: deps.context.current(),
            limits: CONTEXT_LIMITS,
            available: deps.chat.hasContent(),
        });
        return true;
    });
    add('knowledge.learn', 'knowledge', `${API_PREFIX}/learn`, (_req, res, ctx) => {
        const raw = ctx.url.searchParams.get('limit');
        const limit = Math.max(1, Math.min(200, Number.parseInt(raw ?? '100', 10) || 100));
        sendJson(res, 200, { ok: true, entries: deps.learn.list(limit), status: deps.learn.status(), auto: deps.learnAuto.current(), autoStatus: deps.learnAuto.status() });
        return true;
    });
    add('persona.owner', 'persona', `${API_PREFIX}/owner`, (_req, res) => {
        sendJson(res, 200, { ok: true, card: deps.people.ownerCard(), calls: deps.people.calls(), selfCalls: deps.people.selfCalls(), preferred: deps.people.preferredTerm() });
        return true;
    });
    add('audit.facts', 'audit', `${API_PREFIX}/facts`, (_req, res, ctx) => {
        handleFactList(ctx.url, res, deps);
        return true;
    });
    add('persona.people', 'persona', `${API_PREFIX}/people`, (_req, res) => {
        sendJson(res, 200, { ok: true, people: deps.people.cards() });
        return true;
    });
    add('ops.db.tables', 'ops', `${API_PREFIX}/db/tables`, async (_req, res, ctx) => handleDbRead(ctx.path, ctx.url, res, deps));
    add('ops.db.rows', 'ops', `${API_PREFIX}/db/rows`, async (_req, res, ctx) => handleDbRead(ctx.path, ctx.url, res, deps));
    add('ops.db.search', 'ops', `${API_PREFIX}/db/search`, async (_req, res, ctx) => handleDbRead(ctx.path, ctx.url, res, deps));
    add('tools.subplugins', 'tools', `${API_PREFIX}/subplugins`, (_req, res) => {
        handleSubpluginRead(res, deps);
        return true;
    });
    return routes;
}
