import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { isSameOrigin, sendJson } from './http.js';
const ATLAS_REL = 'assets/atlas/atlas.html';
const CORE_REL = 'assets/atlas/atlas.js';
const SETTINGS_REL = 'assets/atlas/settings.js';
const DB_BROWSER_REL = 'assets/atlas/db_browser.js';
const VIEWS_REL = 'assets/atlas/views.js';
const CSS_REL = 'assets/atlas/atlas.css';
const TOKENS_REL = 'assets/atlas/tokens.css';
const SHELL_REL = 'assets/atlas/shell.css';
const SPONSOR_REL = 'assets/atlas/zx.png';
const WORLD_REL = 'assets/atlas/world.js';
const WORLD_CSS_REL = 'assets/atlas/world.css';
const HTML_TYPE = 'text/html; charset=utf-8';
const JS_TYPE = 'application/javascript; charset=utf-8';
const CSS_TYPE = 'text/css; charset=utf-8';
const PNG_TYPE = 'image/png';
export const ATLAS_ASSET_PATHS = [
    'atlas', 'atlas/atlas.js', 'atlas/atlas.css', 'atlas/views.js', 'atlas/settings.js',
    'atlas/db_browser.js', 'atlas/tokens.css', 'atlas/shell.css', 'atlas/zx.png',
    'atlas/world.js', 'atlas/world.css',
];
const ATLAS_ASSETS = new Map([
    ['atlas', { rel: ATLAS_REL, type: HTML_TYPE }],
    ['atlas/atlas.js', { rel: CORE_REL, type: JS_TYPE }],
    ['atlas/atlas.css', { rel: CSS_REL, type: CSS_TYPE }],
    ['atlas/views.js', { rel: VIEWS_REL, type: JS_TYPE }],
    ['atlas/settings.js', { rel: SETTINGS_REL, type: JS_TYPE }],
    ['atlas/db_browser.js', { rel: DB_BROWSER_REL, type: JS_TYPE }],
    ['atlas/tokens.css', { rel: TOKENS_REL, type: CSS_TYPE }],
    ['atlas/shell.css', { rel: SHELL_REL, type: CSS_TYPE }],
    ['atlas/zx.png', { rel: SPONSOR_REL, type: PNG_TYPE }],
    ['atlas/world.js', { rel: WORLD_REL, type: JS_TYPE }],
    ['atlas/world.css', { rel: WORLD_CSS_REL, type: CSS_TYPE }],
]);
function candidatesFor(rel) {
    const starts = [];
    try {
        starts.push(fileURLToPath(import.meta.url));
    }
    catch {
    }
    const entry = process.argv[1];
    if (typeof entry === 'string' && entry !== '') {
        try {
            starts.push(resolve(entry));
        }
        catch { }
    }
    const home = process.env['DSH_HOME'];
    const profile = process.env['DSH_PROFILE'];
    if (typeof home === 'string' && home !== '' && typeof profile === 'string' && profile !== '') {
        starts.push(join(home, 'profiles', profile, 'package.json'));
    }
    const seen = new Set();
    const out = [];
    for (const start of starts) {
        let dir = dirname(start);
        for (;;) {
            const full = join(dir, rel);
            if (!seen.has(full)) {
                seen.add(full);
                out.push(full);
            }
            const parent = dirname(dir);
            if (parent === dir)
                break;
            dir = parent;
        }
    }
    return out;
}
export function atlasAssetCandidates(key) {
    const rel = ATLAS_ASSETS.get(key)?.rel;
    return rel === undefined ? [] : candidatesFor(rel);
}
export function atlasAssetPath(key) {
    return atlasAssetCandidates(key).find((path) => existsSync(path));
}
export function atlasHtmlCandidates() {
    return atlasAssetCandidates('atlas');
}
export function atlasSettingsCandidates() {
    return atlasAssetCandidates('atlas/settings.js');
}
export function atlasHtmlPath() {
    return atlasAssetPath('atlas');
}
export function atlasSettingsPath() {
    return atlasAssetPath('atlas/settings.js');
}
function stampOf(path) {
    try {
        const st = statSync(path);
        return `${st.size}-${Math.floor(st.mtimeMs)}`;
    }
    catch {
        return '';
    }
}
function fingerprint(text) {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i += 1) {
        h ^= text.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16);
}
const gzipCopies = new Map();
function gzipOf(path, etag, text) {
    const key = `${path}\u0000${etag}`;
    const hit = gzipCopies.get(key);
    if (hit !== undefined)
        return hit;
    const buf = gzipSync(Buffer.from(text, 'utf8'), { level: 9 });
    gzipCopies.set(key, buf);
    if (gzipCopies.size > 12) {
        const oldest = gzipCopies.keys().next().value;
        if (oldest !== undefined)
            gzipCopies.delete(oldest);
    }
    return buf;
}
function headerText(req, name) {
    const raw = req.headers[name];
    return typeof raw === 'string' ? raw : Array.isArray(raw) ? raw.join(',') : '';
}
function acceptsGzip(req) {
    return /\bgzip\b/i.test(headerText(req, 'accept-encoding'));
}
export function handleAtlas(req, res, deps = {}) {
    if (!isSameOrigin(req)) {
        sendJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'cross-origin' } });
        return true;
    }
    const url = new URL(req.url ?? '/', 'http://persona.local');
    const at = url.pathname.indexOf('/atlas');
    const key = at >= 0 ? url.pathname.slice(at + 1) : '';
    const asset = ATLAS_ASSETS.get(key);
    if (asset === undefined) {
        sendJson(res, 404, { ok: false, error: { code: 'atlas-not-found', message: url.pathname } });
        return true;
    }
    const isHtml = key === 'atlas';
    const isSettings = key === 'atlas/settings.js';
    const defaultRead = (path) => readFileSync(path, 'utf8');
    const assetLocator = deps.assetPath;
    const read = isHtml ? (deps.read ?? defaultRead)
        : isSettings ? (deps.settingsRead ?? deps.read ?? defaultRead)
            : (deps.assetRead ?? deps.read ?? defaultRead);
    const locate = isHtml ? (deps.path ?? atlasHtmlPath)
        : isSettings ? (deps.settingsPath ?? deps.path ?? atlasSettingsPath)
            : (assetLocator === undefined ? () => atlasAssetPath(key) : () => assetLocator(key));
    const path = locate();
    if (path === undefined) {
        const candidates = atlasAssetCandidates(key);
        sendJson(res, 500, {
            ok: false,
            error: {
                code: 'atlas-missing',
                message: `找不到星图资源：${asset.rel}（试过 ${candidates.slice(0, 8).join('、') || '无候选'}）`,
            },
        });
        return true;
    }
    if (asset.type.startsWith('image/')) {
        let bytes;
        try {
            bytes = (deps.assetBytes ?? ((p) => readFileSync(p)))(path);
        }
        catch (error) {
            sendJson(res, 500, {
                ok: false,
                error: { code: 'atlas-unreadable', message: `读取星图资源失败：${error instanceof Error ? error.message : String(error)}` },
            });
            return true;
        }
        if (bytes.length === 0) {
            sendJson(res, 500, { ok: false, error: { code: 'atlas-empty', message: `星图资源是空文件：${asset.rel}` } });
            return true;
        }
        const stamp = stampOf(path);
        const etag = stamp === '' ? `"b-${bytes.length}"` : `"a-${stamp}"`;
        res.setHeader('cache-control', 'no-cache');
        res.setHeader('etag', etag);
        res.setHeader('vary', 'accept-encoding');
        const inm = headerText(req, 'if-none-match');
        if (inm !== '' && inm.split(',').some((tag) => tag.trim() === etag)) {
            res.statusCode = 304;
            res.end();
            return true;
        }
        res.statusCode = 200;
        res.setHeader('content-type', asset.type);
        res.setHeader('x-frame-options', 'SAMEORIGIN');
        res.end(bytes);
        return true;
    }
    let content;
    try {
        content = read(path);
    }
    catch (error) {
        sendJson(res, 500, {
            ok: false,
            error: { code: 'atlas-unreadable', message: `读取星图资源失败：${error instanceof Error ? error.message : String(error)}` },
        });
        return true;
    }
    if (typeof content !== 'string' || content.trim() === '') {
        sendJson(res, 500, { ok: false, error: { code: 'atlas-empty', message: `星图资源是空文件：${asset.rel}` } });
        return true;
    }
    const stamp = stampOf(path);
    const etag = stamp === '' ? `"c-${fingerprint(content)}"` : `"a-${stamp}"`;
    res.setHeader('cache-control', 'no-cache');
    res.setHeader('etag', etag);
    res.setHeader('vary', 'accept-encoding');
    const inm = headerText(req, 'if-none-match');
    if (inm !== '' && inm.split(',').some((tag) => tag.trim() === etag)) {
        res.statusCode = 304;
        res.end();
        return true;
    }
    res.statusCode = 200;
    res.setHeader('content-type', asset.type);
    res.setHeader('x-frame-options', 'SAMEORIGIN');
    if (acceptsGzip(req) && content.length > 1024) {
        res.setHeader('content-encoding', 'gzip');
        res.end(gzipOf(path, etag, content));
        return true;
    }
    res.end(content);
    return true;
}
