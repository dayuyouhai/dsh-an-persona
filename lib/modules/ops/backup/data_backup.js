import { createHash, randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync, } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
const DB_FILE = 'persona.db';
const DB_SIDECARS = ['-wal', '-shm'];
const DERIVED_FILES = ['object_index.db'];
const SETTINGS_FILE = 'persona-settings.json';
const SETTINGS_FILES = [SETTINGS_FILE];
const MEMORY_FILES = [DB_FILE];
const FILES_DIR = 'files';
const SKIP_FILES = new Set(['backup-state.json', 'wake-state.json', 'consolidation-state.json']);
export function collectDataFiles(dataDir, scope = 'all', options = {}) {
    const files = [];
    if (scope === 'all' || scope === 'memory') {
        for (const name of MEMORY_FILES) {
            const full = join(dataDir, name);
            if (existsSync(full) && statSync(full).isFile())
                files.push(toEntry(dataDir, full));
        }
        files.push(...fileTreeEntries(dataDir, options.skipAbs));
    }
    if (scope === 'all' || scope === 'settings') {
        for (const name of settingNames(dataDir)) {
            files.push(toEntry(dataDir, join(dataDir, name)));
        }
    }
    return files.sort((left, right) => left.path.localeCompare(right.path));
}
function fileTreeEntries(dataDir, skipAbs) {
    const root = join(dataDir, FILES_DIR);
    if (!existsSync(root) || !statSync(root).isDirectory())
        return [];
    const skip = skipAbs === undefined ? undefined : resolve(skipAbs);
    const out = [];
    const visit = (abs) => {
        if (skip !== undefined) {
            const here = resolve(abs);
            if (here === skip || here.startsWith(`${skip}${sep}`))
                return;
        }
        for (const entry of readdirSync(abs, { withFileTypes: true })) {
            const full = join(abs, entry.name);
            if (entry.isSymbolicLink())
                continue;
            if (entry.isDirectory()) {
                visit(full);
                continue;
            }
            if (!entry.isFile() || entry.name.endsWith('.part'))
                continue;
            out.push(toEntry(dataDir, full));
        }
    };
    visit(root);
    return out;
}
function settingNames(dataDir) {
    return SETTINGS_FILES
        .filter((name) => !SKIP_FILES.has(name) && existsSync(join(dataDir, name)))
        .slice()
        .sort();
}
function toEntry(dataDir, full) {
    const buffer = readFileSync(full);
    return {
        path: slash(relative(dataDir, full)),
        bytes: buffer.length,
        sha256: createHash('sha256').update(buffer).digest('hex'),
    };
}
function slash(value) {
    return value.split('\\').join('/');
}
function stamp(at = new Date()) {
    const pad = (n) => String(n).padStart(2, '0');
    return (`${at.getFullYear()}${pad(at.getMonth() + 1)}${pad(at.getDate())}` +
        `-${pad(at.getHours())}${pad(at.getMinutes())}${pad(at.getSeconds())}`);
}
function readManifest(dir) {
    const file = join(dir, 'manifest.json');
    if (!existsSync(file))
        return undefined;
    try {
        const raw = JSON.parse(readFileSync(file, 'utf8'));
        if (typeof raw.id !== 'string' || raw.id === '')
            return undefined;
        if (!Array.isArray(raw.files))
            return undefined;
        const scope = raw.scope === 'memory' || raw.scope === 'settings' ? raw.scope : 'all';
        return {
            id: raw.id,
            at: typeof raw.at === 'string' ? raw.at : '',
            reason: typeof raw.reason === 'string' ? raw.reason : '',
            scope,
            fileCount: typeof raw.fileCount === 'number' ? raw.fileCount : raw.files.length,
            totalBytes: typeof raw.totalBytes === 'number' ? raw.totalBytes : 0,
            files: raw.files.filter((item) => typeof item === 'object' && item !== null &&
                typeof item.path === 'string' &&
                typeof item.sha256 === 'string'),
        };
    }
    catch {
        return undefined;
    }
}
function uniqueDir(destDir, base) {
    let dir = join(destDir, base);
    let index = 1;
    while (existsSync(dir)) {
        dir = join(destDir, `${base}.${index}`);
        index += 1;
        if (index > 99)
            throw new Error(`backup-id-collision:${base}`);
    }
    return dir;
}
function snapshotDb(source, target, strict = false) {
    let db;
    try {
        db = new DatabaseSync(source, { timeout: 5000 });
        db.exec(`VACUUM INTO '${target.replace(/'/g, "''")}'`);
        return;
    }
    catch (error) {
        if (strict)
            throw error instanceof Error ? error : new Error(String(error));
    }
    finally {
        try {
            db?.close();
        }
        catch {
        }
    }
    copyFileSync(source, target);
}
export function copyDataDir(source, target, options = {}) {
    const from = resolve(source);
    const to = resolve(target);
    const overwrite = options.overwrite === true;
    if (from === to)
        throw new Error('same-dir');
    if (!overwrite) {
        for (const name of [DB_FILE, SETTINGS_FILE, 'files']) {
            if (existsSync(join(to, name)))
                throw new Error(`target-occupied:${name}`);
        }
    }
    mkdirSync(to, { recursive: true });
    const stage = join(to, `.persona-migrate-${randomUUID().slice(0, 8)}`);
    mkdirSync(stage, { recursive: true });
    const backup = join(to, `.persona-replaced-${randomUUID().slice(0, 8)}`);
    const moved = [];
    let backupMade = false;
    try {
        let database = false;
        let settings = false;
        if (existsSync(join(from, DB_FILE))) {
            snapshotDb(join(from, DB_FILE), join(stage, DB_FILE), true);
            database = true;
        }
        if (existsSync(join(from, SETTINGS_FILE))) {
            copyFileSync(join(from, SETTINGS_FILE), join(stage, SETTINGS_FILE));
            settings = true;
        }
        let files = 0;
        let bytes = 0;
        if (existsSync(join(from, 'files'))) {
            cpSync(join(from, 'files'), join(stage, 'files'), { recursive: true });
            const stats = treeStats(join(from, 'files'));
            files = stats.files;
            bytes = stats.bytes;
        }
        if (overwrite) {
            mkdirSync(backup, { recursive: true });
            backupMade = true;
            for (const name of [DB_FILE, SETTINGS_FILE, 'files']) {
                if (!existsSync(join(to, name)))
                    continue;
                renameSync(join(to, name), join(backup, name));
            }
        }
        for (const name of [DB_FILE, SETTINGS_FILE, 'files']) {
            if (!existsSync(join(stage, name)))
                continue;
            renameSync(join(stage, name), join(to, name));
            moved.push(name);
        }
        if (backupMade)
            rmSync(backup, { recursive: true, force: true });
        return { database, settings, files, bytes };
    }
    catch (error) {
        for (const name of moved) {
            try {
                rmSync(join(to, name), { recursive: true, force: true });
            }
            catch {
            }
        }
        if (backupMade) {
            for (const name of [DB_FILE, SETTINGS_FILE, 'files']) {
                if (!existsSync(join(backup, name)))
                    continue;
                try {
                    renameSync(join(backup, name), join(to, name));
                }
                catch {
                }
            }
            try {
                rmSync(backup, { recursive: true, force: true });
            }
            catch {
            }
        }
        throw error;
    }
    finally {
        rmSync(stage, { recursive: true, force: true });
    }
}
function treeStats(root) {
    let files = 0;
    let bytes = 0;
    const walk = (dir) => {
        for (const entry of readdirSync(dir, { withFileTypes: true })) {
            const full = join(dir, entry.name);
            if (entry.isDirectory())
                walk(full);
            else if (entry.isFile()) {
                files += 1;
                bytes += statSync(full).size;
            }
        }
    };
    walk(root);
    return { files, bytes };
}
export function createDataBackup(dataDir, destDir, reason, now = new Date()) {
    const files = collectDataFiles(dataDir, 'all', { skipAbs: destDir });
    if (!existsSync(destDir))
        mkdirSync(destDir, { recursive: true });
    const dir = uniqueDir(destDir, `data-${stamp(now)}`);
    const tree = join(dir, 'files');
    mkdirSync(tree, { recursive: true });
    const entries = [];
    for (const file of files) {
        const source = join(dataDir, ...file.path.split('/'));
        const target = join(tree, ...file.path.split('/'));
        mkdirSync(join(target, '..'), { recursive: true });
        if (file.path === DB_FILE)
            snapshotDb(source, target);
        else
            copyFileSync(source, target);
        const buffer = readFileSync(target);
        entries.push({
            path: file.path,
            bytes: buffer.length,
            sha256: createHash('sha256').update(buffer).digest('hex'),
        });
    }
    const manifest = {
        id: dir.split(/[\\/]/).pop() ?? `data-${stamp(now)}`,
        at: now.toISOString(),
        reason,
        scope: 'all',
        fileCount: entries.length,
        totalBytes: entries.reduce((sum, file) => sum + file.bytes, 0),
        files: entries,
    };
    writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
    return manifest;
}
export function listDataBackups(destDir) {
    if (!existsSync(destDir))
        return [];
    const out = [];
    for (const name of readdirSync(destDir)) {
        const manifest = readManifest(join(destDir, name));
        if (manifest === undefined)
            continue;
        out.push({
            id: manifest.id,
            at: manifest.at,
            reason: manifest.reason,
            scope: manifest.scope,
            fileCount: manifest.fileCount,
            totalBytes: manifest.totalBytes,
        });
    }
    return out.sort((left, right) => right.id.localeCompare(left.id));
}
export function verifyDataBackup(destDir, id) {
    const manifest = readManifest(join(destDir, id));
    if (manifest === undefined)
        return [`manifest 缺失或损坏：${id}`];
    const problems = [];
    for (const file of manifest.files) {
        const full = join(destDir, id, 'files', ...file.path.split('/'));
        if (!existsSync(full)) {
            problems.push(`缺文件：${file.path}`);
            continue;
        }
        const actual = createHash('sha256').update(readFileSync(full)).digest('hex');
        if (actual !== file.sha256)
            problems.push(`内容不符：${file.path}`);
    }
    return problems;
}
export function restoreDataBackup(dataDir, destDir, id, scope = 'all', now = new Date()) {
    const problems = verifyDataBackup(destDir, id);
    if (problems.length > 0)
        throw new Error(`backup-verify-failed:${problems[0]}`);
    const manifest = readManifest(join(destDir, id));
    if (manifest === undefined)
        throw new Error(`backup-missing:${id}`);
    const safety = createDataBackup(dataDir, destDir, 'pre-restore', now);
    const wanted = manifest.files.filter((file) => inScope(file.path, scope));
    let restored = 0;
    let missing = 0;
    for (const file of wanted) {
        const source = join(destDir, id, 'files', ...file.path.split('/'));
        const target = join(dataDir, ...file.path.split('/'));
        if (!existsSync(target))
            missing += 1;
        mkdirSync(join(target, '..'), { recursive: true });
        if (file.path === DB_FILE) {
            for (const suffix of DB_SIDECARS)
                rmSync(`${target}${suffix}`, { force: true });
        }
        copyFileSync(source, target);
        restored += 1;
    }
    if (wanted.some((file) => file.path === DB_FILE)) {
        for (const name of DERIVED_FILES)
            for (const suffix of ['', ...DB_SIDECARS])
                rmSync(join(dataDir, `${name}${suffix}`), { force: true });
    }
    return { safetyId: safety.id, restored, missing };
}
function inScope(path, scope) {
    const isMemory = MEMORY_FILES.includes(path) ||
        path === FILES_DIR || path.startsWith(`${FILES_DIR}/`);
    const isSetting = !path.includes('/') && path.endsWith('.json') && !SKIP_FILES.has(path) && !isMemory;
    if (scope === 'memory')
        return isMemory;
    if (scope === 'settings')
        return isSetting;
    return isMemory || isSetting;
}
export function removeDataBackup(destDir, id) {
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(id) || id.includes('..'))
        return false;
    const root = resolve(destDir);
    const dir = resolve(root, id);
    if (!dir.startsWith(`${root}${sep}`))
        return false;
    if (readManifest(dir) === undefined)
        return false;
    rmSync(dir, { recursive: true, force: true });
    return true;
}
export function pruneDataBackups(destDir, keep) {
    const limit = Math.max(1, Math.floor(keep));
    const all = listDataBackups(destDir);
    const doomed = all.slice(limit);
    for (const item of doomed) {
        rmSync(join(destDir, item.id), { recursive: true, force: true });
    }
    return doomed.map((item) => item.id);
}
export function defaultBackupDir(dataDir) {
    return join(dataDir, 'backups');
}
