import { MAX_ATTACHMENTS, attachmentErrorMessage, parseAttachments, toPromptAttachments, } from '../../core/attachment.js';
import { expandTextAttachments, resolveStored } from './file_routes.js';
import { handlePickDir } from './dir_picker.js';
import { visionMaxBytes } from './vision_settings.js';
import { API_PREFIX, isAdmitted, readJsonBody, sendJson } from './http.js';
import { atlasExternalUrl, openInDefaultBrowser } from './open_browser.js';
import { handleWeatherWrite } from './weather_route.js';
import { isDirectScope, OWNER_SCOPE } from '../../core/scope.js';
import { handleSubpluginInstall, handleSubpluginWrite } from './subplugin_routes.js';
import { handleTerms } from './terms_route.js';
import { handlePersonDelete, handlePersonRetire, handlePersonRevise } from './person_routes.js';
import { handleFactRetract, handleFactRevise } from './fact_routes.js';
import { handleGrowth } from './growth_route.js';
import { handleModelUpload } from './model_upload_route.js';
import { handleModelKinds, clearDownloadTask } from './model_download_route.js';
import { handleModelSource } from './model_source_route.js';
import { handleFactAudit } from './fact_audit_routes.js';
import { handleSearchWrites } from './search_routes.js';
import { handleMindWrite } from './mind_routes.js';
export async function handleWrite(path, req, res, deps) {
    const asRecord = (value) => typeof value === 'object' && value !== null ? value : {};
    if (path === `${API_PREFIX}/fact-audit/run` || path === `${API_PREFIX}/fact-audit/calibration/answer` || path === `${API_PREFIX}/fact-audit/calibration/skip` || path === `${API_PREFIX}/fact-audit/calibration/config` || path.startsWith(`${API_PREFIX}/fact-audit/`)) {
        if (await handleFactAudit(req, res, new URL(path, 'http://local'), path, 'POST', deps))
            return;
    }
    const readSmall = async (limit) => {
        try {
            return { ok: true, body: await readJsonBody(req, limit) };
        }
        catch (error) {
            sendJson(res, 400, { ok: false, error: { code: 'bad-body', message: error instanceof Error ? error.message : String(error) } });
            return { ok: false };
        }
    };
    const saveSettings = async (limit, save, code) => {
        const parsed = await readSmall(limit);
        if (!parsed.ok)
            return undefined;
        const result = save(parsed.body);
        if (result.ok)
            return result;
        sendJson(res, 400, { ok: false, error: { code: result.error ?? code } });
        return undefined;
    };
    if (path === `${API_PREFIX}/subplugins/install`) {
        await handleSubpluginInstall(req, res, deps);
        return;
    }
    if (path === `${API_PREFIX}/subplugins`) {
        await handleSubpluginWrite(req, res, deps);
        return;
    }
    if (path === `${API_PREFIX}/data-dir/pick`) {
        await handlePickDir(res, deps, '选择鲸梦数据目录');
        return;
    }
    if (path === `${API_PREFIX}/data-dir`) {
        const parsed = await readSmall(8 * 1024);
        if (!parsed.ok)
            return;
        const result = deps.dataDirSettings.save(parsed.body);
        if (!result.ok) {
            sendJson(res, result.conflict === true ? 409 : 400, {
                ok: false,
                error: { code: result.error },
                ...(result.view === undefined ? {} : { dataDir: result.view }),
                ...(result.probe === undefined ? {} : { probe: result.probe }),
            });
            return;
        }
        sendJson(res, 200, {
            ok: true,
            dataDir: result.view,
            ...(result.migrated === undefined ? {} : { migrated: result.migrated }),
        });
        return;
    }
    if (path === `${API_PREFIX}/window/open`) {
        if (!isAdmitted(req, deps.hostAdmit)) {
            sendJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'cross-origin' } });
            return;
        }
        const rawHost = req.headers['host'];
        const url = atlasExternalUrl(Array.isArray(rawHost) ? rawHost[0] : rawHost);
        if (url === undefined) {
            sendJson(res, 400, {
                ok: false,
                error: { code: 'bad-host', message: 'Host 不是本机回环地址，拒绝打开外部浏览器' },
            });
            return;
        }
        const open = deps.openBrowser ?? ((target) => openInDefaultBrowser(target));
        if (!open(url)) {
            sendJson(res, 500, { ok: false, error: { code: 'open-failed', message: '拉起默认浏览器失败' } });
            return;
        }
        sendJson(res, 200, { ok: true, url });
        return;
    }
    if (path === `${API_PREFIX}/feed`) {
        const imageLimit = visionMaxBytes(deps.visionSettings.current());
        const FEED_BODY_LIMIT = MAX_ATTACHMENTS * Math.ceil(imageLimit * 4 / 3) + 512 * 1024;
        let body;
        try {
            body = await readJsonBody(req, FEED_BODY_LIMIT);
        }
        catch (error) {
            sendJson(res, 400, { ok: false, error: { code: 'bad-body', message: error instanceof Error ? error.message : String(error) } });
            return;
        }
        const record = asRecord(body);
        const retryOf = typeof record['retryOf'] === 'string' ? record['retryOf'] : '';
        const stored = resolveStored(deps.files, record['fileIds']);
        const parsed = parseAttachments(record['attachments'], { maxImageBytes: imageLimit });
        if (!parsed.ok) {
            sendJson(res, 400, { ok: false, error: { code: parsed.reason, message: attachmentErrorMessage(parsed.reason) } });
            return;
        }
        const attachments = parsed.value;
        const images = attachments.filter((item) => item.kind === 'image');
        let refs = [];
        if (images.length > 0) {
            const admission = await deps.admitImages(images);
            if (!admission.ok) {
                sendJson(res, 400, { ok: false, error: { code: admission.code, message: admission.message } });
                return;
            }
            refs = admission.value;
        }
        const promptAttachments = await expandTextAttachments(deps.files, stored, toPromptAttachments(attachments, refs));
        const typedText = typeof record['text'] === 'string' ? record['text'] : '';
        const text = typedText.trim() === '' && attachments.length > 0 ? '（他发来了附件，看看是什么）' : typedText;
        if (text.trim() === '') {
            sendJson(res, 400, { ok: false, error: { code: 'empty-text' } });
            return;
        }
        const raw = res;
        const writer = typeof raw.write === 'function'
            ? (chunk) => {
                ;
                raw.write.call(res, chunk);
            }
            : undefined;
        if (writer !== undefined) {
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache');
            res.setHeader('X-Accel-Buffering', 'no');
            if (typeof raw.flushHeaders === 'function')
                raw.flushHeaders.call(res);
        }
        const streamed = [];
        const appendPanel = (role, text, why, attachments) => deps.chat.append(role, text, why, attachments, undefined, 'panel');
        let recordSaved;
        const chatIds = [];
        try {
            const recordUser = () => {
                if (retryOf !== '')
                    return;
                if (typedText.trim() !== '')
                    for (const item of stored)
                        deps.files.annotate?.(item.id, { context: typedText });
                const saved = appendPanel('user', text, undefined, stored);
                if (saved === undefined)
                    return;
                recordSaved = { id: saved.id, at: saved.at };
                chatIds.push(saved.id);
                if (writer !== undefined) {
                    writer(`${JSON.stringify({ type: 'record', role: 'user', id: saved.id, at: saved.at })}\n`);
                }
            };
            deps.lastChannel?.mark(OWNER_SCOPE);
            const result = await deps.feed({ text, mentions: record['mentions'] === true, ...(promptAttachments.length === 0 ? {} : { attachments: promptAttachments }), ...(stored.length === 0 ? {} : { files: stored.flatMap((item) => deps.files.meta(item.id) ?? []) }), record: recordUser, deferCommit: true }, writer === undefined
                ? undefined
                : {
                    onMessage: (message) => {
                        const saved = appendPanel('persona', message);
                        if (saved !== undefined)
                            chatIds.push(saved.id);
                        streamed.push(message);
                        writer(`${JSON.stringify({ type: 'message', text: message, index: streamed.length - 1, id: saved?.id ?? '' })}\n`);
                    },
                });
            if (writer !== undefined) {
                result.commitTurn?.(chatIds);
                writer(`${JSON.stringify({ type: 'done', ok: true, ...result, streamed: streamed.length })}\n`);
                res.end();
                return;
            }
            const onceIds = [];
            if (result.planKind === 'speak') {
                const segments = result.segments ?? [];
                for (let index = 0; index < segments.length; index += 1) {
                    const message = segments[index];
                    if (message === undefined || message.trim() === '')
                        continue;
                    const saved = appendPanel('persona', message, index === 0 ? result.why : undefined);
                    if (saved !== undefined) {
                        onceIds.push({ id: saved.id, at: saved.at });
                        chatIds.push(saved.id);
                    }
                }
            }
            result.commitTurn?.(chatIds);
            sendJson(res, 200, {
                ok: true,
                ...result,
                savedIds: onceIds,
                ...(recordSaved === undefined ? {} : { recordId: recordSaved.id, recordAt: recordSaved.at }),
            });
        }
        catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            if (writer !== undefined) {
                writer(`${JSON.stringify({ type: 'error', code: 'feed-failed', message })}\n`);
                res.end();
                return;
            }
            sendJson(res, 500, { ok: false, error: { code: 'feed-failed', message } });
        }
        return;
    }
    if (path === `${API_PREFIX}/typing`) {
        const body = asRecord(await readJsonBody(req, 1024).catch(() => ({})));
        deps.setTyping(body['typing'] === true);
        sendJson(res, 200, { ok: true });
        return;
    }
    if (path === `${API_PREFIX}/adjust`) {
        sendJson(res, 410, { ok: false, error: { code: 'gone', message: '倾向改为自评，面板只读' } });
        return;
    }
    if (path === `${API_PREFIX}/profile`) {
        const saved = await saveSettings(1024 * 1024, (patch) => deps.persona.saveProfile(patch), 'profile-failed');
        if (saved !== undefined)
            sendJson(res, 200, { ok: true, version: saved.version, profile: saved.profile });
        return;
    }
    if (path === `${API_PREFIX}/persona/rollback`) {
        const parsed = await readSmall(1024);
        if (!parsed.ok)
            return;
        const raw = parsed.body.version;
        const version = typeof raw === 'number' ? raw : Number.parseInt(typeof raw === 'string' ? raw : '', 10);
        if (!Number.isInteger(version) || version <= 0) {
            sendJson(res, 400, { ok: false, error: { code: 'bad-version', message: 'version 必须是正整数' } });
            return;
        }
        const message = deps.persona.rollback(version);
        sendJson(res, 200, { ok: true, message });
        return;
    }
    if (await handleGrowth(path, req, res, deps))
        return;
    if (path === `${API_PREFIX}/backup/pick-dir`)
        return handlePickDir(res, deps);
    if (path === `${API_PREFIX}/wake`) {
        const parsed = await readSmall(4 * 1024);
        if (!parsed.ok)
            return;
        const body = parsed.body;
        const result = deps.wakeSettings.save(body);
        if (result.ok) {
            sendJson(res, 200, {
                ok: true,
                wake: deps.wakeSettings.current(),
                settings: result.settings,
            });
        }
        else {
            sendJson(res, 400, { ok: false, error: { code: result.error ?? 'wake-failed' } });
        }
        return;
    }
    if (path === `${API_PREFIX}/reject`) {
        const saved = await saveSettings(1024, (patch) => deps.rejectSettings.save(patch), 'reject-failed');
        if (saved !== undefined)
            sendJson(res, 200, { ok: true, reject: deps.rejectSettings.current(), stats: deps.rejectStats.snapshot() });
        return;
    }
    if (path === `${API_PREFIX}/reply`) {
        if (!deps.replySettings) {
            sendJson(res, 503, { ok: false, error: { code: 'reply-unavailable' } });
            return;
        }
        const saved = await saveSettings(1024, (patch) => deps.replySettings.save(patch), 'reply-failed');
        if (saved !== undefined)
            sendJson(res, 200, { ok: true, reply: deps.replySettings.current() });
        return;
    }
    if (path === `${API_PREFIX}/diary`) {
        const saved = await saveSettings(1024, (patch) => deps.diarySettings.save(patch), 'diary-failed');
        if (saved !== undefined)
            sendJson(res, 200, { ok: true, diary: saved.settings });
        return;
    }
    if (path === `${API_PREFIX}/weather`)
        return handleWeatherWrite(req, res, deps);
    if (path.startsWith(`${API_PREFIX}/memory/mind/`)) {
        if (await handleMindWrite(path, req, res, deps))
            return;
    }
    const backupScope = (value) => value === 'memory' || value === 'settings' ? value : 'all';
    if (path === `${API_PREFIX}/backup/create`) {
        try {
            sendJson(res, 200, { ok: true, backup: deps.backup.create() });
        }
        catch (error) {
            sendJson(res, 500, { ok: false, error: { code: 'backup-failed', message: error instanceof Error ? error.message : String(error) } });
        }
        return;
    }
    if (path === `${API_PREFIX}/backup/delete`) {
        const parsed = await readSmall(4 * 1024);
        if (!parsed.ok)
            return;
        const record = asRecord(parsed.body);
        const id = typeof record['id'] === 'string' ? record['id'].trim() : '';
        if (id === '') {
            sendJson(res, 400, { ok: false, error: { code: 'id-required' } });
            return;
        }
        if (!deps.backup.remove(id)) {
            sendJson(res, 404, { ok: false, error: { code: 'backup-not-found' } });
            return;
        }
        sendJson(res, 200, { ok: true, removed: id });
        return;
    }
    if (path === `${API_PREFIX}/backup/restore`) {
        const parsed = await readSmall(4 * 1024);
        if (!parsed.ok)
            return;
        const body = parsed.body;
        const record = asRecord(body);
        const id = typeof record['id'] === 'string' ? record['id'].trim() : '';
        if (id === '') {
            sendJson(res, 400, { ok: false, error: { code: 'id-required' } });
            return;
        }
        const scope = backupScope(record['scope']);
        const problems = deps.backup.verify(id);
        if (problems.length > 0) {
            sendJson(res, 409, { ok: false, error: { code: 'backup-verify-failed', message: problems.join('；') } });
            return;
        }
        try {
            sendJson(res, 200, { ok: true, result: deps.backup.restore(id, scope) });
        }
        catch (error) {
            sendJson(res, 500, { ok: false, error: { code: 'restore-failed', message: error instanceof Error ? error.message : String(error) } });
        }
        return;
    }
    if (path === `${API_PREFIX}/backup/settings`) {
        const parsed = await readSmall(4 * 1024);
        if (!parsed.ok)
            return;
        const body = parsed.body;
        const result = deps.backup.save(body);
        if (result.ok) {
            sendJson(res, 200, { ok: true, backup: deps.backup.view() });
        }
        else {
            sendJson(res, 400, { ok: false, error: { code: result.error ?? 'backup-failed' } });
        }
        return;
    }
    if (await handleSearchWrites(req, res, path, deps))
        return;
    if (path === `${API_PREFIX}/drift`) {
        const saved = await saveSettings(1024, (patch) => deps.driftSettings.save(patch), 'drift-failed');
        if (saved !== undefined)
            sendJson(res, 200, { ok: true, drift: saved.settings });
        return;
    }
    if (path === `${API_PREFIX}/vision`) {
        const saved = await saveSettings(1024, (patch) => deps.visionSettings.save(patch), 'vision-failed');
        if (saved !== undefined)
            sendJson(res, 200, { ok: true, ...saved.settings });
        return;
    }
    if (await handleModelUpload(req, res, path, deps, (kind) => { clearDownloadTask(kind, deps); }))
        return;
    if (await handleModelKinds(req, res, path, deps))
        return;
    if (await handleModelSource(req, res, path, deps))
        return;
    if (path === `${API_PREFIX}/model`) {
        const saved = await saveSettings(1024, (patch) => deps.modelSettings.save(patch), 'model-failed');
        if (saved !== undefined)
            sendJson(res, 200, { ok: true, ...saved.settings });
        return;
    }
    if (path === `${API_PREFIX}/factcheck/run`) {
        if (deps.factAudit === undefined) {
            sendJson(res, 501, { ok: false, error: { code: 'factcheck-unavailable', message: '事实复核未接线' } });
            return;
        }
        const result = await deps.factAudit.runNow();
        sendJson(res, 200, { ok: true, ...result, status: deps.factAudit.status() });
        return;
    }
    if (path === `${API_PREFIX}/atlas/look`) {
        const parsed = await readSmall(1024);
        if (!parsed.ok)
            return;
        const body = parsed.body;
        const rec = asRecord(body);
        const theme = rec.theme;
        const fontScale = rec.fontScale;
        const sizeRaw = rec.traceTipSize;
        const mapZoom = rec.mapZoom;
        const mapMotion = rec.mapMotion;
        const mapSpin = rec.mapSpin;
        const mapDensity = rec.mapDensity;
        const hasTheme = theme !== undefined;
        const hasFontScale = fontScale !== undefined;
        const hasSize = sizeRaw !== undefined;
        const hasMapZoom = mapZoom !== undefined;
        const hasMapMotion = mapMotion !== undefined;
        const hasMapSpin = mapSpin !== undefined;
        const hasMapDensity = mapDensity !== undefined;
        const LOOK_THEMES = ['void', 'dusk', 'paper'];
        const FONT_MIN = 0.7;
        const FONT_MAX = 1.6;
        const MAP_ZOOM_MIN = 0.7;
        const MAP_ZOOM_MAX = 1.8;
        const MAP_SPINS = ['off', 'slow', 'normal'];
        const MAP_DENSITIES = ['auto', 'light', 'full'];
        if (hasTheme || hasFontScale) {
            if (typeof theme !== 'string' || !LOOK_THEMES.includes(theme)) {
                sendJson(res, 400, { ok: false, error: { code: 'bad-theme', message: 'theme 必须是 void / dusk / paper' } });
                return;
            }
            if (typeof fontScale !== 'number' || !Number.isFinite(fontScale) || fontScale < FONT_MIN || fontScale > FONT_MAX) {
                sendJson(res, 400, { ok: false, error: { code: 'bad-font-scale', message: `fontScale 必须是有穷数且 ${FONT_MIN}–${FONT_MAX}` } });
                return;
            }
        }
        if (hasMapZoom && (typeof mapZoom !== 'number' || !Number.isFinite(mapZoom) || mapZoom < MAP_ZOOM_MIN || mapZoom > MAP_ZOOM_MAX)) {
            sendJson(res, 400, { ok: false, error: { code: 'bad-map-zoom', message: `mapZoom 必须是有穷数且 ${MAP_ZOOM_MIN}–${MAP_ZOOM_MAX}` } });
            return;
        }
        if (hasMapMotion && typeof mapMotion !== 'boolean') {
            sendJson(res, 400, { ok: false, error: { code: 'bad-map-motion', message: 'mapMotion 必须是 boolean' } });
            return;
        }
        if (hasMapSpin && (typeof mapSpin !== 'string' || !MAP_SPINS.includes(mapSpin))) {
            sendJson(res, 400, { ok: false, error: { code: 'bad-map-spin', message: 'mapSpin 必须是 off / slow / normal' } });
            return;
        }
        if (hasMapDensity && (typeof mapDensity !== 'string' || !MAP_DENSITIES.includes(mapDensity))) {
            sendJson(res, 400, { ok: false, error: { code: 'bad-map-density', message: 'mapDensity 必须是 auto / light / full' } });
            return;
        }
        let size;
        if (hasSize) {
            const value = asRecord(sizeRaw);
            const width = value.width;
            const height = value.height;
            if (typeof width !== 'number' || !Number.isFinite(width) || width < 420 || width > 10_000 ||
                typeof height !== 'number' || !Number.isFinite(height) || height < 260 || height > 10_000) {
                sendJson(res, 400, {
                    ok: false,
                    error: { code: 'bad-trace-tip-size', message: 'traceTipSize 的 width/height 必须是 420–10000 / 260–10000 的数' },
                });
                return;
            }
            size = { width, height };
        }
        const currentRaw = deps.settingsStore.read('look');
        const current = typeof currentRaw === 'object' && currentRaw !== null && !Array.isArray(currentRaw)
            ? currentRaw
            : {};
        const next = { ...current };
        if (hasTheme)
            next.theme = theme;
        if (hasFontScale)
            next.fontScale = fontScale;
        if (size !== undefined)
            next.traceTipSize = size;
        if (hasMapZoom)
            next.mapZoom = mapZoom;
        if (hasMapMotion)
            next.mapMotion = mapMotion;
        if (hasMapSpin)
            next.mapSpin = mapSpin;
        if (hasMapDensity)
            next.mapDensity = mapDensity;
        const result = deps.settingsStore.save('look', next);
        if (!result.ok) {
            sendJson(res, 400, { ok: false, error: { code: result.error ?? 'look-failed' } });
            return;
        }
        sendJson(res, 200, { ok: true, look: next });
        return;
    }
    if (path === `${API_PREFIX}/debug`) {
        const parsed = await readSmall(1024);
        if (!parsed.ok)
            return;
        const body = parsed.body;
        const enabled = body.enabled;
        if (typeof enabled !== 'boolean') {
            sendJson(res, 400, { ok: false, error: { code: 'no-valid-field' } });
            return;
        }
        const next = deps.debug.setEnabled(enabled);
        sendJson(res, 200, { ok: true, ...deps.debug.status(), enabled: next });
        return;
    }
    if (path === `${API_PREFIX}/debug/clear`) {
        const cleared = deps.debug.clear();
        sendJson(res, 200, { ok: true, removed: cleared.removed, freedBytes: cleared.bytes, ...deps.debug.status() });
        return;
    }
    if (path === `${API_PREFIX}/debug/mind`) {
        const parsed = await readSmall(1024);
        if (!parsed.ok)
            return;
        const body = parsed.body;
        const raw = body.mode;
        if (raw !== 'normal' && raw !== 'imagine') {
            sendJson(res, 400, { ok: false, error: { code: 'bad-mode', message: 'mode 只能是 normal 或 imagine' } });
            return;
        }
        try {
            sendJson(res, 200, await deps.mindDebug(raw));
        }
        catch (error) {
            sendJson(res, 500, { ok: false, error: { code: 'mind-debug-failed', message: error instanceof Error ? error.message : String(error) } });
        }
        return;
    }
    if (path === `${API_PREFIX}/consolidation/retry`) {
        if (deps.consolidationRetry === undefined) {
            sendJson(res, 501, { ok: false, error: { code: 'consolidation-retry-unavailable' } });
            return;
        }
        const result = await deps.consolidationRetry();
        sendJson(res, 200, { ok: true, retried: result.retried, holes: result.holes, started: result.started });
        return;
    }
    if (path === `${API_PREFIX}/context`) {
        const saved = await saveSettings(4 * 1024, (patch) => deps.context.save(patch), 'context-failed');
        if (saved !== undefined)
            sendJson(res, 200, { ok: true, window: saved.window });
        return;
    }
    if (path === `${API_PREFIX}/owner`) {
        const saved = await saveSettings(4 * 1024, (patch) => deps.people.saveOwner(patch), 'owner-failed');
        if (saved !== undefined)
            sendJson(res, 200, { ok: true, card: saved.card });
        return;
    }
    if (path === `${API_PREFIX}/aliases`) {
        const parsed = await readSmall(4 * 1024);
        if (!parsed.ok)
            return;
        const body = parsed.body;
        const row = typeof body === 'object' && body !== null ? body : {};
        const who = typeof row['who'] === 'string' ? row['who'].trim() : '';
        if (who === '') {
            sendJson(res, 400, { ok: false, error: { code: 'who-required', message: '需要一个平台会话 ID，比如 qq:u.<openid>' } });
            return;
        }
        if (row['action'] === 'unlink') {
            sendJson(res, 200, { ok: true, aliases: deps.aliases.unlink(who), observed: deps.accounts.list() });
            return;
        }
        if (!isDirectScope(who)) {
            sendJson(res, 400, { ok: false, error: { code: 'who-invalid', message: '只支持私聊会话 ID，比如 wx:u.<id> 或 qq:u.<openid>；群线不会进主账号' } });
            return;
        }
        const canonical = typeof row['canonical'] === 'string' && row['canonical'].trim() !== '' ? row['canonical'].trim() : deps.people.ownerCard().who;
        const why = typeof row['why'] === 'string' ? row['why'] : '';
        sendJson(res, 200, { ok: true, aliases: deps.aliases.link({ who, canonical, why }), observed: deps.accounts.list() });
        return;
    }
    if (path.startsWith(`${API_PREFIX}/facts/`) && path.endsWith('/revise'))
        return handleFactRevise(req, res, deps);
    if (path.startsWith(`${API_PREFIX}/facts/`) && path.endsWith('/retract'))
        return handleFactRetract(req, res, deps);
    if (path === `${API_PREFIX}/person/retire`)
        return handlePersonRetire(req, res, deps);
    if (path === `${API_PREFIX}/person/revise`)
        return handlePersonRevise(req, res, deps);
    if (path === `${API_PREFIX}/person/delete`)
        return handlePersonDelete(req, res, deps);
    if (path === `${API_PREFIX}/terms`)
        return handleTerms(req, res, deps);
    sendJson(res, 404, { ok: false, error: { code: 'not-found', message: path } });
}
