import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parsePackageJson, SUBPLUGIN_ID_PATTERN } from './config/subplugin_package.js';
const PLUGIN_DIR = 'plugins';
export function packagePluginsRoot() {
    return join(dirname(fileURLToPath(import.meta.url)), '..', PLUGIN_DIR);
}
export function subpluginRoot(root) {
    return root;
}
export function subpluginDir(root, dir) {
    return join(subpluginRoot(root), dir);
}
export function packageDir(root, dir) {
    return subpluginDir(root, dir);
}
export async function writePackage(root, dir, files) {
    const target = packageDir(root, dir);
    await mkdir(target, { recursive: true });
    for (const [relative, bytes] of files) {
        const full = join(target, ...relative.split('/'));
        await mkdir(dirname(full), { recursive: true });
        await writeFile(full, Buffer.from(bytes));
    }
}
export async function removePackage(root, dir) {
    await rm(subpluginDir(root, dir), { recursive: true, force: true });
}
export function discoverPackages(root, note) {
    if (!existsSync(root))
        return [];
    const out = [];
    for (const item of readdirSync(root, { withFileTypes: true })) {
        if (!item.isDirectory() || !SUBPLUGIN_ID_PATTERN.test(item.name))
            continue;
        const folder = join(root, item.name);
        const manifestFile = join(folder, 'package.json');
        if (!existsSync(manifestFile) || !statSync(manifestFile).isFile())
            continue;
        let parsed;
        try {
            parsed = JSON.parse(readFileSync(manifestFile, 'utf8'));
        }
        catch {
            note?.(`subplugin:discover:${item.name}:bad-package-json`);
            continue;
        }
        const read = parsePackageJson(parsed, item.name);
        if (!read.ok) {
            note?.(`subplugin:discover:${item.name}:${read.code}`);
            continue;
        }
        const entry = join(folder, ...read.manifest.entry.split('/'));
        if (!existsSync(entry)) {
            note?.(`subplugin:discover:${item.name}:missing-entry`);
            continue;
        }
        out.push({ dir: item.name, manifest: read.manifest, module: entry });
    }
    return out;
}
