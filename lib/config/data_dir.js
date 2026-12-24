import { existsSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { createJsonFile } from '../core/json_file.js';
import { defaultDataDir, dshHome } from './paths.js';
export const DATA_DIR_LOCATION_FILE = 'persona-location.json';
export function dataDirLocationPath() {
    return join(dirname(defaultDataDir()), DATA_DIR_LOCATION_FILE);
}
export function readDataDirOverride() {
    const parsed = createJsonFile().read(dataDirLocationPath());
    const raw = parsed !== undefined && typeof parsed['dataDir'] === 'string' ? parsed['dataDir'] : '';
    const normalized = normalizeDataDirInput(raw);
    return normalized.ok ? normalized.dir : '';
}
export function writeDataDirOverride(dir) {
    createJsonFile().writeAtomic(dataDirLocationPath(), { dataDir: resolve(dir) });
}
export function clearDataDirOverride() {
    return createJsonFile().remove(dataDirLocationPath());
}
export function dataDirSelection(configured) {
    const configuredValue = configured.trim();
    const defaultDir = defaultDataDir();
    if (configuredValue !== '') {
        return { dir: configuredValue, source: 'config', override: '', defaultDir };
    }
    const override = readDataDirOverride();
    if (override !== '') {
        const probe = probeDataDir(override);
        if (probe.exists && probe.isDirectory)
            return { dir: override, source: 'panel', override, defaultDir };
        const recovered = findDataDirNear(override) ?? defaultDir;
        return {
            dir: recovered,
            source: sameDataDir(recovered, defaultDir) ? 'default' : 'panel',
            override,
            defaultDir,
            staleOverride: { path: override, reason: probe.exists ? 'not-directory' : 'missing', recovered },
        };
    }
    return { dir: defaultDir, source: 'default', override: '', defaultDir };
}
export function findDataDirNear(missingPath) {
    const roots = [dirname(resolve(missingPath)), dshHome()];
    let best;
    for (const root of roots) {
        let names = [];
        try {
            names = readdirSync(root);
        }
        catch {
            continue;
        }
        for (const name of names) {
            const dir = join(root, name);
            const dbPath = join(dir, 'persona.db');
            if (!existsSync(dbPath))
                continue;
            let bytes = 0;
            try {
                const info = statSync(dbPath);
                bytes = info.isFile() ? info.size : 0;
            }
            catch {
                continue;
            }
            if (bytes <= 0)
                continue;
            if (best === undefined || bytes > best.bytes)
                best = { dir, bytes };
        }
    }
    return best?.dir;
}
export function normalizeDataDirInput(raw) {
    if (typeof raw !== 'string')
        return { ok: false, code: 'bad-type' };
    let text = raw.trim();
    if (text.length >= 2) {
        const first = text[0];
        const last = text[text.length - 1];
        if ((first === '"' && last === '"') || (first === "'" && last === "'")) {
            text = text.slice(1, -1).trim();
        }
    }
    if (text === '')
        return { ok: true, dir: '' };
    if (text.includes('\u0000'))
        return { ok: false, code: 'bad-path' };
    if (text === '~')
        text = homedir();
    else if (text.startsWith('~/') || text.startsWith('~\\'))
        text = join(homedir(), text.slice(2));
    if (!isAbsolute(text))
        return { ok: false, code: 'relative-path' };
    return { ok: true, dir: resolve(text) };
}
export function probeDataDir(dir) {
    const target = resolve(dir);
    let exists = false;
    let isDirectory = false;
    try {
        const info = statSync(target);
        exists = true;
        isDirectory = info.isDirectory();
    }
    catch {
    }
    return {
        dir: target,
        exists,
        isDirectory,
        hasDatabase: exists && isDirectory && existsSync(join(target, 'persona.db')),
        hasAttachments: exists && isDirectory && existsSync(join(target, 'files')),
        hasSettings: exists && isDirectory && existsSync(join(target, 'persona-settings.json')),
    };
}
export function browseDataDir(input) {
    const normalized = input === null || input.trim() === ''
        ? { ok: true, dir: homedir() }
        : normalizeDataDirInput(input);
    if (!normalized.ok)
        return { ok: false, error: 'bad-path' };
    const target = resolve(normalized.dir);
    let info;
    try {
        info = statSync(target);
    }
    catch {
        return { ok: false, error: 'not-found' };
    }
    if (!info.isDirectory())
        return { ok: false, error: 'not-directory' };
    const entries = [];
    for (const entry of readdirSync(target, { withFileTypes: true })) {
        const full = join(target, entry.name);
        if (!entry.isDirectory()) {
            if (!entry.isSymbolicLink())
                continue;
            try {
                if (!statSync(full).isDirectory())
                    continue;
            }
            catch {
                continue;
            }
        }
        entries.push({ name: entry.name, path: full });
    }
    entries.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'));
    const truncated = entries.length > 300;
    const visible = truncated ? entries.slice(0, 300) : entries;
    const parentPath = dirname(target);
    return {
        ok: true,
        listing: {
            path: target,
            parent: parentPath === target ? null : parentPath,
            entries: visible,
            truncated,
            hasDatabase: existsSync(join(target, 'persona.db')),
        },
    };
}
export function sameDataDir(a, b) {
    return comparable(a) === comparable(b);
}
export function isDataDirInside(child, parent) {
    const rel = relative(comparable(parent), comparable(child));
    return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel);
}
function comparable(value) {
    const resolved = resolve(value);
    return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}
