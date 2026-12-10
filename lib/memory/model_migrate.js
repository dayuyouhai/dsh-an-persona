import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { downloadsDir, modelDir, modelStateDir, packagedVectorRoot } from './model_paths.js';
function dirBytes(dir) {
    let sum = 0;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name);
        sum += entry.isDirectory() ? dirBytes(path) : statSync(path).size;
    }
    return sum;
}
function movePath(from, to) {
    if (!existsSync(from))
        return { moved: 0, bytes: 0 };
    try {
        if (lstatSync(from).isSymbolicLink())
            return { moved: 0, bytes: 0 };
    }
    catch {
        return { moved: 0, bytes: 0 };
    }
    const sourceStat = statSync(from);
    if (!existsSync(to)) {
        mkdirSync(dirname(to), { recursive: true });
        const bytesOf = (path) => sourceStat.isDirectory() ? dirBytes(path) : statSync(path).size;
        try {
            renameSync(from, to);
            return { moved: 1, bytes: bytesOf(to) };
        }
        catch {
            try {
                cpSync(from, to, { recursive: true, force: false, errorOnExist: false });
                const bytes = bytesOf(to);
                if (bytes !== bytesOf(from))
                    return { moved: 0, bytes: 0, failed: `复制不完整：${to}` };
                rmSync(from, { recursive: true, force: true });
                return { moved: 1, bytes };
            }
            catch (error) {
                return { moved: 0, bytes: 0, failed: error instanceof Error ? error.message : String(error) };
            }
        }
    }
    if (!sourceStat.isDirectory() || !statSync(to).isDirectory())
        return { moved: 0, bytes: 0 };
    let moved = 0;
    let bytes = 0;
    let failed;
    for (const entry of readdirSync(from, { withFileTypes: true })) {
        const source = join(from, entry.name);
        const target = join(to, entry.name);
        const result = movePath(source, target);
        moved += result.moved;
        bytes += result.bytes;
        if (result.failed !== undefined)
            failed = result.failed;
    }
    return { moved, bytes, ...(failed === undefined ? {} : { failed }) };
}
export function migratePackageModels(from = packagedVectorRoot(), to = modelDir(), stateTo = modelStateDir(), downloadsTo = downloadsDir()) {
    if (!existsSync(from))
        return { moved: false, from, to, reason: 'no-legacy' };
    let moved = 0;
    let bytes = 0;
    let failed;
    for (const [source, target] of [
        [join(from, 'model'), to],
        [join(from, '.state'), stateTo],
        [join(from, '.downloads'), downloadsTo],
    ]) {
        const result = movePath(source, target);
        moved += result.moved;
        bytes += result.bytes;
        if (result.failed !== undefined)
            failed = result.failed;
    }
    if (failed !== undefined)
        return { moved: moved > 0, from, to, reason: `failed:${failed}`, bytes };
    if (moved === 0)
        return { moved: false, from, to, reason: 'target-present' };
    return { moved: true, from, to, bytes };
}
