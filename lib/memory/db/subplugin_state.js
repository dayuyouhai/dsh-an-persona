import { existsSync, readFileSync, readdirSync, rmdirSync, statSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
const STORE_MAX_BYTES = 2 * 1024 * 1024;
const VALUE_MAX_BYTES = 512 * 1024;
const KEY_MAX = 64;
const LEGACY_MARK = 'import:subplugin_state:';
function checkKey(key) {
    const text = String(key).trim();
    if (text === '' || text.length > KEY_MAX)
        throw new Error('bad-key');
    return text;
}
function jsonOf(value) {
    const text = JSON.stringify(value);
    return text === undefined ? undefined : text;
}
function memoryStore() {
    const rows = new Map();
    const tableOf = (pluginId) => {
        let table = rows.get(pluginId);
        if (table === undefined) {
            table = new Map();
            rows.set(pluginId, table);
        }
        return table;
    };
    return {
        read(pluginId, key) {
            const row = tableOf(pluginId).get(checkKey(key));
            if (row === undefined)
                return undefined;
            try {
                return JSON.parse(row.text);
            }
            catch {
                return undefined;
            }
        },
        write(pluginId, key, value) {
            const text = jsonOf(value);
            if (text === undefined) {
                tableOf(pluginId).delete(checkKey(key));
                return;
            }
            const bytes = Buffer.byteLength(text, 'utf8');
            if (bytes > VALUE_MAX_BYTES)
                throw new Error('value-too-large');
            const table = tableOf(pluginId);
            const old = table.get(checkKey(key));
            const total = [...table.values()].reduce((sum, row) => sum + row.bytes, 0);
            if (total - (old?.bytes ?? 0) + bytes > STORE_MAX_BYTES)
                throw new Error('store-too-large');
            table.set(checkKey(key), { text, bytes });
        },
        remove(pluginId, key) {
            tableOf(pluginId).delete(checkKey(key));
        },
        keys(pluginId) {
            return [...tableOf(pluginId).keys()];
        },
        clear(pluginId) {
            rows.delete(pluginId);
        },
    };
}
function dbStore(handle) {
    return {
        read(pluginId, key) {
            const cleanKey = checkKey(key);
            const row = handle.db.prepare('SELECT value FROM subplugin_state WHERE plugin_id = ? AND key = ?').get(pluginId, cleanKey);
            if (row === undefined)
                return undefined;
            try {
                return JSON.parse(row.value);
            }
            catch {
                return undefined;
            }
        },
        write(pluginId, key, value) {
            const cleanKey = checkKey(key);
            const text = jsonOf(value);
            if (text === undefined) {
                handle.db.prepare('DELETE FROM subplugin_state WHERE plugin_id = ? AND key = ?').run(pluginId, cleanKey);
                return;
            }
            const bytes = Buffer.byteLength(text, 'utf8');
            if (bytes > VALUE_MAX_BYTES)
                throw new Error('value-too-large');
            handle.transact(() => {
                const old = handle.db.prepare('SELECT bytes FROM subplugin_state WHERE plugin_id = ? AND key = ?').get(pluginId, cleanKey);
                const total = handle.db.prepare('SELECT COALESCE(SUM(bytes), 0) AS bytes FROM subplugin_state WHERE plugin_id = ?').get(pluginId);
                if (total.bytes - (old?.bytes ?? 0) + bytes > STORE_MAX_BYTES)
                    throw new Error('store-too-large');
                handle.db.prepare('INSERT INTO subplugin_state (plugin_id, key, value, updated_at, bytes) VALUES (?, ?, ?, ?, ?) ' +
                    'ON CONFLICT(plugin_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, bytes = excluded.bytes').run(pluginId, cleanKey, text, new Date().toISOString(), bytes);
            });
        },
        remove(pluginId, key) {
            handle.db.prepare('DELETE FROM subplugin_state WHERE plugin_id = ? AND key = ?').run(pluginId, checkKey(key));
        },
        keys(pluginId) {
            const rows = handle.db.prepare('SELECT key FROM subplugin_state WHERE plugin_id = ? ORDER BY key').all(pluginId);
            return rows.map((row) => row.key);
        },
        clear(pluginId) {
            handle.db.prepare('DELETE FROM subplugin_state WHERE plugin_id = ?').run(pluginId);
        },
    };
}
export function createSubpluginStateStore(handle) {
    return handle === undefined ? memoryStore() : dbStore(handle);
}
export function createSubpluginData(state, pluginId) {
    return {
        store: {
            read: (key) => state.read(pluginId, key),
            write: (key, value) => state.write(pluginId, key, value),
            remove: (key) => state.remove(pluginId, key),
            keys: () => state.keys(pluginId),
        },
    };
}
function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function cleanLegacyDir(dir, note) {
    const dataDir = join(dir, 'data');
    if (!existsSync(dataDir)) {
        try {
            rmdirSync(dir);
        }
        catch {
        }
        return;
    }
    const entries = readdirSync(dataDir, { withFileTypes: true });
    if (entries.some((entry) => !entry.isFile() || entry.name !== 'store.json')) {
        note?.(`subplugin:state:legacy-kept:${dir}`);
        return;
    }
    try {
        if (entries.some((entry) => entry.name === 'store.json'))
            unlinkSync(join(dataDir, 'store.json'));
        rmdirSync(dataDir);
        rmdirSync(dir);
    }
    catch {
    }
}
export function importLegacySubpluginStores(state, handle, dataDir, note) {
    if (handle === undefined)
        return;
    const root = join(dataDir, 'subplugins');
    if (!existsSync(root) || !statSync(root).isDirectory())
        return;
    for (const entry of readdirSync(root, { withFileTypes: true })) {
        if (!entry.isDirectory())
            continue;
        const dir = join(root, entry.name);
        const data = join(dir, 'data');
        const file = join(data, 'store.json');
        const marker = `${LEGACY_MARK}${entry.name}`;
        const marked = handle.db.prepare('SELECT value FROM meta WHERE key = ?').get(marker);
        if (marked === undefined && existsSync(file)) {
            let parsed;
            try {
                parsed = JSON.parse(readFileSync(file, 'utf8'));
            }
            catch {
                note?.(`subplugin:state:bad-store:${entry.name}`);
                continue;
            }
            if (!isRecord(parsed)) {
                note?.(`subplugin:state:bad-store:${entry.name}`);
                continue;
            }
            try {
                for (const [key, value] of Object.entries(parsed))
                    state.write(entry.name, key, value);
                handle.db.prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)').run(marker, '1');
            }
            catch (error) {
                note?.(`subplugin:state:import-failed:${entry.name}:${error instanceof Error ? error.message : String(error)}`);
                continue;
            }
        }
        cleanLegacyDir(dir, note);
    }
    try {
        if (readdirSync(root).length === 0)
            rmdirSync(root);
    }
    catch {
    }
}
