import { readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';
function collectSources(dir) {
    let entries;
    try {
        entries = readdirSync(dir, { withFileTypes: true });
    }
    catch {
        return [];
    }
    const found = [];
    for (const entry of entries) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) {
            found.push(...collectSources(full));
            continue;
        }
        if (entry.isFile() && entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) {
            found.push(full);
        }
    }
    return found;
}
export function packageRoot(entryUrl) {
    return fileURLToPath(new URL('../', entryUrl));
}
export function staleBuild(entryUrl) {
    const root = packageRoot(entryUrl);
    const srcDir = join(root, 'src');
    const libDir = join(root, 'lib');
    let newest;
    for (const file of collectSources(srcDir)) {
        let mtimeMs;
        try {
            mtimeMs = statSync(file).mtimeMs;
        }
        catch {
            continue;
        }
        if (newest === undefined || mtimeMs > newest.mtimeMs)
            newest = { file, mtimeMs };
    }
    if (newest === undefined)
        return undefined;
    const compiled = join(libDir, relative(srcDir, newest.file)).replace(/\.ts$/, '.js');
    let builtAt;
    try {
        builtAt = statSync(compiled).mtimeMs;
    }
    catch {
        builtAt = 0;
    }
    if (builtAt >= newest.mtimeMs)
        return undefined;
    const at = new Date(newest.mtimeMs).toISOString();
    return {
        file: relative(root, newest.file),
        at,
        message: `源码比产物新：${relative(root, newest.file)}（${at}）晚于 lib 里的编译结果，现在跑的是旧代码。先 npm run build，再重启宿主`,
    };
}
