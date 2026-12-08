import { gunzipSync } from 'node:zlib';
import { parsePackageJson, relativeEntry } from './config/subplugin_package.js';
const MAX_UNPACKED = 24 * 1024 * 1024;
const MAX_FILE = 8 * 1024 * 1024;
const MAX_FILES = 300;
const MAX_SINGLE_BYTES = 2 * 1024 * 1024;
function fail(code) {
    return { ok: false, code };
}
function cString(buffer, start, length) {
    const slice = buffer.subarray(start, start + length);
    const zero = slice.indexOf(0);
    return slice.subarray(0, zero === -1 ? slice.length : zero).toString('utf8').trim();
}
function octal(text) {
    if (text === '')
        return 0;
    const value = Number.parseInt(text, 8);
    return Number.isFinite(value) && value >= 0 ? value : 0;
}
function safeRelative(raw) {
    const text = raw.replace(/\\/g, '/').replace(/^\.\/+/, '');
    if (text === '' || text.startsWith('/'))
        return undefined;
    if (/^[a-zA-Z]:/.test(text))
        return undefined;
    const parts = text.split('/');
    if (parts.some((part) => part === '' || part === '.' || part === '..'))
        return undefined;
    return parts.join('/');
}
function readTar(buffer) {
    const files = new Map();
    let offset = 0;
    let total = 0;
    while (offset + 512 <= buffer.length) {
        const header = buffer.subarray(offset, offset + 512);
        const name = cString(header, 0, 100);
        if (name === '')
            break;
        const prefix = cString(header, 345, 155);
        const full = prefix === '' ? name : `${prefix}/${name}`;
        const size = octal(cString(header, 124, 12));
        const type = header[156] === 0 ? '0' : String.fromCharCode(header[156] ?? 0);
        const dataStart = offset + 512;
        const dataEnd = dataStart + size;
        if (dataEnd > buffer.length)
            return { ok: false, code: 'bad-tar' };
        if (type === '0' || type === '5' || type === 'x' || type === 'g') {
            if (type === '0') {
                const safe = safeRelative(full);
                if (safe === undefined)
                    return { ok: false, code: 'bad-path' };
                if (files.has(safe))
                    return { ok: false, code: 'duplicate-entry' };
                if (size > MAX_FILE)
                    return { ok: false, code: 'file-too-large' };
                total += size;
                if (total > MAX_UNPACKED)
                    return { ok: false, code: 'package-too-large' };
                if (files.size >= MAX_FILES)
                    return { ok: false, code: 'too-many-files' };
                files.set(safe, buffer.subarray(dataStart, dataEnd));
            }
        }
        else {
            return { ok: false, code: 'unsupported-entry' };
        }
        offset = dataStart + Math.ceil(size / 512) * 512;
    }
    if (files.size === 0)
        return { ok: false, code: 'empty-package' };
    return { ok: true, files };
}
function stripPackRoot(files) {
    const list = [...files.keys()];
    if (list.length === 0 || !list.every((path) => path.startsWith('package/')))
        return files;
    const out = new Map();
    for (const [path, bytes] of files)
        out.set(path.slice('package/'.length), bytes);
    return out;
}
function readPackageJson(files, fallbackName) {
    const raw = files.get('package.json');
    if (raw === undefined)
        return fail('missing-package-json');
    let parsed;
    try {
        parsed = JSON.parse(Buffer.from(raw).toString('utf8'));
    }
    catch {
        return fail('bad-package-json');
    }
    const result = parsePackageJson(parsed, fallbackName);
    if (!result.ok)
        return result;
    if (!files.has(result.manifest.entry))
        return fail('missing-entry');
    return { ok: true, manifest: result.manifest, files };
}
function baseName(filename) {
    return filename.split(/[\\/]/).pop() ?? '';
}
function readSingle(filename, bytes) {
    const name = baseName(filename);
    const dot = name.lastIndexOf('.');
    const stem = dot <= 0 ? name : name.slice(0, dot);
    if (stem === '')
        return fail('bad-filename');
    if (bytes.byteLength > MAX_SINGLE_BYTES)
        return fail('file-too-large');
    const entry = relativeEntry(name);
    if (entry === undefined)
        return fail('bad-filename');
    const parsed = parsePackageJson({ name: stem }, stem);
    if (!parsed.ok)
        return parsed;
    const manifest = { ...parsed.manifest, entry, title: stem.slice(0, 40) };
    return { ok: true, manifest, files: new Map([[entry, bytes]]) };
}
export function readSubpluginPack(filename, bytes) {
    const lower = baseName(filename).toLowerCase();
    if (lower.endsWith('.tgz') || lower.endsWith('.tar.gz')) {
        let raw;
        try {
            raw = gunzipSync(Buffer.from(bytes), { maxOutputLength: MAX_UNPACKED + 1024 * 1024 });
        }
        catch {
            return fail('bad-gzip');
        }
        const tar = readTar(raw);
        if (!tar.ok)
            return tar;
        const files = stripPackRoot(tar.files);
        const stem = lower.replace(/\.tar\.gz$|\.tgz$/, '');
        return readPackageJson(files, stem);
    }
    if (lower.endsWith('.mjs') || lower.endsWith('.js') || lower.endsWith('.cjs')) {
        return readSingle(filename, bytes);
    }
    return fail('bad-format');
}
