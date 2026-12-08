import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createSubpluginHost } from './controller/subplugin_host.js';
import { createSubpluginSettings, SUBPLUGIN_LIMIT, SUBPLUGIN_MERGE_MAX_SECONDS } from './config/subplugin_settings.js';
import { discoverPackages, packageDir, packagePluginsRoot, removePackage, writePackage } from './subplugin_install.js';
import { readSubpluginPack } from './subplugin_pack.js';
import { createSubpluginData } from './memory/db/subplugin_state.js';
import { createQrLogin } from './ui/host/subplugin_qr.js';
import { writeBehavior } from './memory/debug_log.js';
export function subpluginSpecifier(module, stamp) {
    if (module.startsWith('/') || /^[a-zA-Z]:[\\/]/.test(module)) {
        const base = pathToFileURL(module).href;
        return stamp === undefined ? base : `${base}?dsh=${stamp}`;
    }
    return module;
}
function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
const ACCOUNT_FIELDS = {
    wechat: ['botToken', 'ilinkUserId', 'ilinkBotId'],
    qq: ['appId', 'clientSecret'],
};
const REQUIRED_ACCOUNT_FIELDS = {
    wechat: ['botToken'],
    qq: ['appId', 'clientSecret'],
};
function accountFieldsOf(entry) {
    const kind = entry.qrLogin?.kind;
    return kind === undefined ? [] : ACCOUNT_FIELDS[kind];
}
function requiredAccountFieldsOf(entry) {
    const kind = entry.qrLogin?.kind;
    return kind === undefined ? [] : REQUIRED_ACCOUNT_FIELDS[kind];
}
function stateKeyOf(entry) {
    return entry.dir ?? entry.id;
}
const OWNER_CLAIM_KEY = 'ownerClaim';
async function defaultsOf(entry) {
    if (entry.dir === undefined)
        return undefined;
    try {
        const text = await readFile(join(dirname(entry.module), 'package.json'), 'utf8');
        const parsed = JSON.parse(text);
        const config = parsed.dsh?.persona?.config;
        return isRecord(config) ? config : undefined;
    }
    catch {
        return undefined;
    }
}
function reasonOf(error) {
    return error instanceof Error ? error.message : String(error);
}
export function createSubpluginsApi(deps) {
    const store = createSubpluginSettings(deps.settings);
    const pluginsRoot = deps.pluginsDir ?? packagePluginsRoot();
    const discovered = discoverPackages(pluginsRoot, deps.note);
    for (const item of discovered) {
        const list = store.entries();
        const existing = list.find((entry) => entry.id === item.manifest.id);
        if (existing !== undefined) {
            const defaults = isRecord(item.manifest.config) ? item.manifest.config : undefined;
            const current = isRecord(existing.config) ? existing.config : undefined;
            const nextConfig = defaults === undefined
                ? existing.config
                : { ...defaults, ...(current ?? {}) };
            const qrLogin = item.manifest.qrLogin;
            const configChanged = JSON.stringify(nextConfig) !== JSON.stringify(existing.config);
            const qrChanged = qrLogin !== undefined && (existing.qrLogin?.kind !== qrLogin.kind || existing.qrLogin.label !== qrLogin.label);
            const pathChanged = existing.module !== item.module || existing.dir !== item.dir;
            const metaChanged = existing.title !== item.manifest.title
                || (item.manifest.version !== undefined && existing.version !== item.manifest.version)
                || (item.manifest.description !== undefined && existing.description !== item.manifest.description);
            if (pathChanged || metaChanged || configChanged || qrChanged) {
                const saved = store.put({
                    ...existing,
                    module: item.module,
                    dir: item.dir,
                    title: item.manifest.title,
                    ...(item.manifest.version === undefined ? {} : { version: item.manifest.version }),
                    ...(item.manifest.description === undefined ? {} : { description: item.manifest.description }),
                    ...(configChanged ? { config: nextConfig } : {}),
                    ...(qrChanged ? { qrLogin } : {}),
                });
                if (!saved.ok)
                    deps.note(`subplugin:discover:${item.dir}:${saved.code ?? 'save-failed'}`);
            }
            continue;
        }
        if (list.length >= SUBPLUGIN_LIMIT) {
            deps.note(`subplugin:discover:${item.dir}:limit-reached`);
            break;
        }
        const saved = store.put({
            id: item.manifest.id,
            title: item.manifest.title,
            module: item.module,
            enabled: true,
            dir: item.dir,
            source: 'builtin',
            ...(item.manifest.version === undefined ? {} : { version: item.manifest.version }),
            ...(item.manifest.description === undefined ? {} : { description: item.manifest.description }),
            ...(item.manifest.config === undefined ? {} : { config: item.manifest.config }),
            ...(item.manifest.qrLogin === undefined ? {} : { qrLogin: item.manifest.qrLogin }),
        });
        if (!saved.ok)
            deps.note(`subplugin:discover:${item.dir}:${saved.code ?? 'save-failed'}`);
    }
    const runtimeOf = (entry) => {
        const data = createSubpluginData(deps.state, stateKeyOf(entry));
        return {
            id: entry.id,
            title: entry.title,
            version: entry.version ?? '',
            packageDir: dirname(entry.module),
            chat: deps.chat,
            actions: {
                register: (def) => {
                    const dispose = deps.actions.register(def, entry.id);
                    writeBehavior(deps.debug, 'subplugin', {
                        name: 'action.register',
                        ok: true,
                        plugin: entry.id,
                        detail: def.name,
                    });
                    return dispose;
                },
            },
            data: {
                store: {
                    read: (key) => data.store.read(key),
                    write: (key, value) => {
                        data.store.write(key, value);
                        writeBehavior(deps.debug, 'subplugin', { name: 'data.write', ok: true, plugin: entry.id, detail: key });
                    },
                    remove: (key) => {
                        data.store.remove(key);
                        writeBehavior(deps.debug, 'subplugin', { name: 'data.remove', ok: true, plugin: entry.id, detail: key });
                    },
                    keys: () => data.store.keys(),
                },
            },
            accounts: {
                observe: (input) => {
                    deps.accounts.observe({ ...input, pluginId: entry.id });
                    writeBehavior(deps.debug, 'subplugin', { name: 'account.observe', ok: true, plugin: entry.id, detail: input.who });
                    if (isRecord(entry.config) && entry.config['autoLink'] === false)
                        return;
                    if (data.store.read(OWNER_CLAIM_KEY) !== undefined)
                        return;
                    let claimed = false;
                    try {
                        claimed = deps.accounts.claimOwner({ who: input.who, why: 'first-message' });
                    }
                    catch (error) {
                        deps.note(`subplugin:${entry.id}:owner-claim:${reasonOf(error)}`);
                        return;
                    }
                    if (!claimed)
                        return;
                    data.store.write(OWNER_CLAIM_KEY, { at: new Date().toISOString(), who: input.who });
                },
            },
            log: (message) => {
                const text = String(message).slice(0, 200);
                deps.note(`subplugin:${entry.id}:${text}`);
                writeBehavior(deps.debug, 'subplugin', { name: 'log', ok: true, plugin: entry.id, detail: text });
            },
        };
    };
    const host = createSubpluginHost({
        mount: (plugin, config, entry) => {
            const register = deps.ctx.plugin;
            if (typeof register !== 'function')
                throw new Error('ctx-plugin-unavailable');
            return register.call(deps.ctx, plugin, { ...(isRecord(config) ? config : {}), $persona: runtimeOf(entry) });
        },
        load: (module) => import(subpluginSpecifier(module, Date.now())),
        onUnmount: (id) => deps.actions.dropOwner(id),
        note: deps.note,
    });
    const sync = () => {
        const started = Date.now();
        return host.sync(store.entries()).then((result) => {
            writeBehavior(deps.debug, 'lifecycle', { name: 'subplugin.sync', ok: true, ms: Date.now() - started });
            return result;
        }, (error) => {
            writeBehavior(deps.debug, 'lifecycle', {
                name: 'subplugin.sync',
                ok: false,
                ms: Date.now() - started,
                detail: reasonOf(error),
            });
            throw error;
        });
    };
    void sync().catch((error) => { deps.note(`subplugin:sync:${reasonOf(error)}`); });
    deps.ctx.effect?.(() => () => host.dispose(), 'subplugins');
    const view = () => {
        const statuses = new Map(host.status().map((item) => [item.id, item]));
        const entries = store.entries().map((entry) => {
            const status = statuses.get(entry.id);
            return {
                ...entry,
                state: status?.state ?? (entry.enabled ? 'loading' : 'disabled'),
                ...(status?.reason === undefined ? {} : { reason: status.reason }),
                accountFields: accountFieldsOf(entry),
                requiredAccountFields: requiredAccountFieldsOf(entry),
            };
        });
        return {
            entries,
            max: SUBPLUGIN_LIMIT,
            mergeSeconds: store.mergeSeconds(),
            mergeMax: SUBPLUGIN_MERGE_MAX_SECONDS,
        };
    };
    const setMergeSeconds = async (value) => {
        const result = store.setMergeSeconds(value);
        return result.ok ? { ok: true } : { ok: false, code: result.code };
    };
    const loadQrAdapter = async (id) => {
        const entry = store.entries().find((item) => item.id === id);
        if (entry?.qrLogin === undefined)
            return undefined;
        const file = join(dirname(entry.module), 'qr.mjs');
        const module = await import(subpluginSpecifier(file, Date.now()));
        if (typeof module.start !== 'function' || typeof module.poll !== 'function')
            return undefined;
        return {
            kind: entry.qrLogin.kind,
            start: module.start,
            poll: module.poll,
        };
    };
    const qr = createQrLogin({
        getConfig: (id) => {
            const entry = store.entries().find((item) => item.id === id);
            return entry?.config !== undefined && isRecord(entry.config) ? entry.config : undefined;
        },
        loadAdapter: loadQrAdapter,
    });
    const commit = async (result) => {
        if (!result.ok)
            return { ok: false, code: result.code ?? 'save-failed' };
        await sync();
        return { ok: true };
    };
    const install = async (input) => {
        const pack = readSubpluginPack(input.filename, input.bytes);
        if (!pack.ok)
            return { ok: false, code: pack.code };
        const list = store.entries();
        const existing = list.find((entry) => entry.id === pack.manifest.id);
        if (existing !== undefined && existing.dir === undefined)
            return { ok: false, code: 'duplicate-id' };
        if (existing?.source === 'builtin')
            return { ok: false, code: 'builtin-protected' };
        if (existing === undefined && list.length >= SUBPLUGIN_LIMIT)
            return { ok: false, code: 'limit-reached' };
        if (existing !== undefined) {
            host.unmount(existing.id);
            try {
                await removePackage(pluginsRoot, existing.dir ?? existing.id);
            }
            catch (error) {
                deps.note(`subplugin:replace:${existing.id}:${reasonOf(error)}`);
            }
        }
        try {
            await writePackage(pluginsRoot, pack.manifest.id, pack.files);
        }
        catch (error) {
            deps.note(`subplugin:write:${pack.manifest.id}:${reasonOf(error)}`);
            return { ok: false, code: 'write-failed' };
        }
        const entry = {
            id: pack.manifest.id,
            title: pack.manifest.title,
            module: join(packageDir(pluginsRoot, pack.manifest.id), ...pack.manifest.entry.split('/')),
            enabled: existing?.enabled ?? true,
            dir: pack.manifest.id,
            source: 'upload',
            ...(pack.manifest.version === undefined ? {} : { version: pack.manifest.version }),
            ...(pack.manifest.description === undefined ? {} : { description: pack.manifest.description }),
            ...((existing?.config ?? pack.manifest.config) === undefined
                ? {}
                : { config: existing?.config ?? pack.manifest.config }),
            ...(pack.manifest.qrLogin === undefined ? {} : { qrLogin: pack.manifest.qrLogin }),
        };
        const saved = store.put(entry);
        if (!saved.ok) {
            try {
                await removePackage(pluginsRoot, pack.manifest.id);
            }
            catch {
            }
            return { ok: false, code: saved.code ?? 'save-failed' };
        }
        await sync();
        return { ok: true };
    };
    const applyConfig = async (current, config) => {
        const saved = store.put({ ...current, config });
        if (!saved.ok)
            return { ok: false, code: saved.code ?? 'save-failed' };
        host.unmount(current.id);
        await sync();
        return { ok: true };
    };
    const configure = async (id, config) => {
        if (!isRecord(config))
            return { ok: false, code: 'bad-config' };
        const current = store.entries().find((entry) => entry.id === id);
        if (current === undefined)
            return { ok: false, code: 'not-found' };
        return applyConfig(current, config);
    };
    const reset = async (id) => {
        const current = store.entries().find((entry) => entry.id === id);
        if (current === undefined)
            return { ok: false, code: 'not-found' };
        const defaults = await defaultsOf(current);
        if (defaults === undefined)
            return { ok: false, code: 'defaults-unavailable' };
        const currentConfig = isRecord(current.config) ? current.config : {};
        const kept = {};
        for (const key of accountFieldsOf(current)) {
            const value = currentConfig[key];
            if (typeof value === 'string' && value !== '')
                kept[key] = value;
        }
        return applyConfig(current, { ...defaults, ...kept });
    };
    const clearAccount = async (id) => {
        const current = store.entries().find((entry) => entry.id === id);
        if (current === undefined)
            return { ok: false, code: 'not-found' };
        const fields = accountFieldsOf(current);
        if (fields.length === 0)
            return { ok: false, code: 'account-unsupported' };
        const next = isRecord(current.config) ? { ...current.config } : {};
        for (const key of fields)
            next[key] = '';
        const saved = store.put({ ...current, config: next });
        if (!saved.ok)
            return { ok: false, code: saved.code ?? 'save-failed' };
        host.unmount(current.id);
        deps.state.clear(stateKeyOf(current));
        await sync();
        return { ok: true };
    };
    const remove = async (id) => {
        const target = store.entries().find((entry) => entry.id === id);
        if (target?.source === 'builtin')
            return { ok: false, code: 'builtin-protected' };
        const result = store.remove(id);
        if (!result.ok)
            return { ok: false, code: result.code };
        await sync();
        deps.state.clear(stateKeyOf(result.entry));
        if (result.entry.dir !== undefined) {
            try {
                await removePackage(pluginsRoot, result.entry.dir);
            }
            catch (error) {
                deps.note(`subplugin:remove:${result.entry.id}:${reasonOf(error)}`);
            }
        }
        return { ok: true };
    };
    return {
        view,
        mergeSeconds: () => store.mergeSeconds(),
        setMergeSeconds,
        install,
        toggle: (id, enabled) => commit(store.toggle(id, enabled)),
        configure,
        reset,
        clearAccount,
        remove,
        qrStart: (id) => qr.start(id),
        qrPoll: (id, session) => qr.poll(id, session),
        qrCancel: (session) => qr.cancel(session),
    };
}
