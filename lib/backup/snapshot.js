import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync, } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative, sep } from 'node:path';
export const BACKUP_DIR_NAME = '.rollback';
export function defaultProjectRoot() {
    return fileURLToPath(new URL('../../', import.meta.url));
}
const SKIP_DIRS = new Set(['node_modules', BACKUP_DIR_NAME, '.snapshots', '.git']);
const SKIP_PATHS = new Set(['assets/vector']);
function skipRelPath(rel) {
    for (const path of SKIP_PATHS) {
        if (rel === path || rel.startsWith(`${path}/`))
            return true;
    }
    return false;
}
const FINGERPRINT_SKIP = new Set(['lib']);
export function backupDir(root) {
    const override = process.env['DSH_PERSONA_BACKUP_DIR'];
    if (typeof override === 'string' && override.trim() !== '')
        return override.trim();
    return join(root, '..', BACKUP_DIR_NAME);
}
export function stamp(date = new Date()) {
    const pad = (value) => String(value).padStart(2, '0');
    return [
        date.getFullYear(),
        pad(date.getMonth() + 1),
        pad(date.getDate()),
        '-',
        pad(date.getHours()),
        pad(date.getMinutes()),
        pad(date.getSeconds()),
    ].join('');
}
function hashFile(path) {
    return createHash('sha256').update(readFileSync(path)).digest('hex');
}
function walk(absPath, base, out) {
    if (skipRelPath(relative(base, absPath).split(sep).join('/')))
        return;
    const stats = statSync(absPath);
    if (stats.isDirectory()) {
        for (const entry of readdirSync(absPath)) {
            if (SKIP_DIRS.has(entry))
                continue;
            walk(join(absPath, entry), base, out);
        }
        return;
    }
    out.push({
        path: relative(base, absPath).split(sep).join('/'),
        bytes: stats.size,
        sha256: hashFile(absPath),
    });
}
export function collect(root) {
    const out = [];
    for (const entry of readdirSync(root)) {
        if (SKIP_DIRS.has(entry))
            continue;
        walk(join(root, entry), root, out);
    }
    return out.sort((left, right) => left.path.localeCompare(right.path));
}
export function fingerprint(root) {
    const files = collect(root).filter((file) => !FINGERPRINT_SKIP.has(file.path.split('/')[0] ?? ''));
    return createHash('sha256')
        .update(files.map((file) => `${file.path}:${file.sha256}`).join('\n'))
        .digest('hex');
}
function readManifest(root, id) {
    const path = join(backupDir(root), id, 'manifest.json');
    if (!existsSync(path))
        return undefined;
    try {
        return JSON.parse(readFileSync(path, 'utf8'));
    }
    catch {
        return undefined;
    }
}
export function listBackups(root) {
    const dir = backupDir(root);
    if (!existsSync(dir))
        return [];
    const out = [];
    for (const id of readdirSync(dir)) {
        const manifest = readManifest(root, id);
        if (manifest === undefined)
            continue;
        out.push({
            id,
            at: manifest.at,
            reason: manifest.reason,
            fingerprint: manifest.fingerprint,
            fileCount: manifest.fileCount,
            totalBytes: manifest.totalBytes,
        });
    }
    return out.sort((left, right) => right.id.localeCompare(left.id));
}
export function createBackup(root, reason) {
    const base = stamp();
    let id = base;
    for (let suffix = 2; existsSync(join(backupDir(root), id)); suffix += 1) {
        if (suffix > 20)
            throw new Error(`备份 ${base} 已有 20 个同名副本，检查 .rollback 是否异常`);
        id = `${base}-${suffix}`;
    }
    const target = join(backupDir(root), id);
    const files = collect(root);
    if (files.length === 0)
        throw new Error('没有可备份的文件');
    const tree = join(target, 'tree');
    mkdirSync(tree, { recursive: true });
    for (const entry of readdirSync(root)) {
        if (SKIP_DIRS.has(entry))
            continue;
        cpSync(join(root, entry), join(tree, entry), {
            recursive: true,
            filter: (src) => {
                const rel = relative(root, src).split(sep).join('/');
                return !SKIP_DIRS.has(rel) && !skipRelPath(rel);
            },
        });
    }
    for (const file of files) {
        const copied = join(tree, file.path);
        if (!existsSync(copied))
            throw new Error(`复制失败：${file.path}`);
        if (hashFile(copied) !== file.sha256)
            throw new Error(`复制后哈希不一致：${file.path}`);
    }
    const manifest = {
        id,
        at: new Date().toISOString(),
        reason,
        fingerprint: fingerprint(root),
        fileCount: files.length,
        totalBytes: files.reduce((sum, file) => sum + file.bytes, 0),
        files,
    };
    writeFileSync(join(target, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
    return manifest;
}
export function autoBackup(root, reason) {
    const latest = listBackups(root)[0];
    if (latest === undefined) {
        const manifest = createBackup(root, `${reason}:first`);
        return { created: true, id: manifest.id, reason: 'first', fileCount: manifest.fileCount, totalBytes: manifest.totalBytes };
    }
    if (latest.fingerprint === undefined) {
        const manifest = createBackup(root, `${reason}:no-fingerprint`);
        return { created: true, id: manifest.id, reason: 'no-fingerprint', fileCount: manifest.fileCount, totalBytes: manifest.totalBytes };
    }
    if (latest.fingerprint === fingerprint(root)) {
        return {
            created: false,
            id: latest.id,
            reason: 'unchanged',
            fileCount: latest.fileCount,
            totalBytes: latest.totalBytes,
        };
    }
    const manifest = createBackup(root, reason);
    return { created: true, id: manifest.id, reason: 'changed', fileCount: manifest.fileCount, totalBytes: manifest.totalBytes };
}
export function verifyBackup(root, id) {
    const manifest = readManifest(root, id);
    if (manifest === undefined)
        return [`备份 ${id} 不存在或 manifest 损坏`];
    const tree = join(backupDir(root), id, 'tree');
    const problems = [];
    for (const file of manifest.files) {
        const abs = join(tree, file.path);
        if (!existsSync(abs)) {
            problems.push(`缺失：${file.path}`);
            continue;
        }
        if (hashFile(abs) !== file.sha256)
            problems.push(`内容变化：${file.path}`);
    }
    return problems;
}
export function restoreBackup(root, id) {
    const problems = verifyBackup(root, id);
    if (problems.length > 0) {
        throw new Error(`备份校验未通过：\n- ${problems.join('\n- ')}`);
    }
    const manifest = readManifest(root, id);
    if (manifest === undefined)
        throw new Error(`备份 ${id} 不存在`);
    const tree = join(backupDir(root), id, 'tree');
    for (const file of manifest.files) {
        const to = join(root, file.path);
        mkdirSync(join(to, '..'), { recursive: true });
        cpSync(join(tree, file.path), to);
    }
    return manifest;
}
function removeBackup(root, id) {
    const target = join(backupDir(root), id);
    if (!existsSync(target))
        return false;
    rmSync(target, { recursive: true, force: true });
    return true;
}
export function pruneBackups(root, keep) {
    if (!Number.isFinite(keep) || keep <= 0)
        return [];
    const doomed = listBackups(root).slice(keep);
    for (const backup of doomed)
        removeBackup(root, backup.id);
    return doomed.map((backup) => backup.id);
}
export function formatBytes(bytes) {
    if (bytes < 1024)
        return `${bytes} B`;
    if (bytes < 1024 * 1024)
        return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
