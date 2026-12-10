import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { compareVersions, parseVersion, } from '../core/update_contract.js';
const PACKAGE = 'dsh-an-persona';
const REGISTRIES = ['https://registry.npmmirror.com', 'https://registry.npmjs.org'];
const REPO = 'dayuyouhai/dsh-an-persona';
const RELEASES_URL = `https://api.github.com/repos/${REPO}/releases?per_page=20`;
const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;
const FAIL_BACKOFF_MS = 30 * 60 * 1000;
const TIMEOUT_MS = 8000;
const CACHE_FILE = 'update-cache.json';
function normalizeVersion(value) {
    const parsed = parseVersion(value);
    if (parsed === null)
        return null;
    const core = parsed.parts.join('.');
    return parsed.pre.length === 0 ? core : `${core}-${parsed.pre.join('.')}`;
}
function versionFromAsset(value) {
    if (typeof value !== 'string')
        return null;
    const match = value.trim().match(/^dsh-an-persona-(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\.tgz$/iu);
    return match === null ? null : normalizeVersion(match[1]);
}
function githubUrl(value) {
    if (typeof value !== 'string')
        return null;
    const url = value.trim();
    return url.startsWith(`https://github.com/${REPO}/`) ? url : null;
}
function tarballUrl(registry, version) {
    return `${registry}/${PACKAGE}/-/${PACKAGE}-${version}.tgz`;
}
function isRegistryUrl(value) {
    if (typeof value !== 'string')
        return false;
    return REGISTRIES.some((registry) => value.startsWith(`${registry}/${PACKAGE}/-/${PACKAGE}-`) && value.endsWith('.tgz'));
}
function safeIso(now) {
    return new Date(now).toISOString();
}
function errorCode(error) {
    if (error instanceof Error && error.name === 'AbortError')
        return 'timeout';
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('http-403'))
        return 'rate-limited';
    if (message.includes('http-404'))
        return 'not-found';
    return 'check-failed';
}
function readCache(file) {
    try {
        const raw = JSON.parse(readFileSync(file, 'utf8'));
        if (typeof raw !== 'object' || raw === null || Array.isArray(raw))
            return {};
        const record = raw;
        const cache = {};
        if (typeof record['checkedAt'] === 'string')
            cache.checkedAt = record['checkedAt'];
        if (typeof record['attemptedAt'] === 'string')
            cache.attemptedAt = record['attemptedAt'];
        const latest = normalizeVersion(record['latest']);
        if (latest !== null)
            cache.latest = latest;
        const url = githubUrl(record['url']);
        if (url !== null)
            cache.url = url;
        else if (isRegistryUrl(record['url']))
            cache.url = record['url'];
        if (typeof record['etag'] === 'string')
            cache.etag = record['etag'];
        const dismissed = normalizeVersion(record['dismissedVersion']);
        if (dismissed !== null)
            cache.dismissedVersion = dismissed;
        return cache;
    }
    catch {
        return {};
    }
}
const MAX_NOTES = 6000;
function releaseVersions(release) {
    const assets = Array.isArray(release.assets) ? release.assets : [];
    const out = [];
    const tag = normalizeVersion(release.tag_name);
    if (tag !== null)
        out.push(tag);
    const name = normalizeVersion(release.name);
    if (name !== null)
        out.push(name);
    for (const asset of assets) {
        const version = versionFromAsset(asset.name);
        if (version !== null)
            out.push(version);
    }
    return out;
}
function pickRelease(body) {
    if (!Array.isArray(body))
        return null;
    let best = null;
    for (const entry of body) {
        if (typeof entry !== 'object' || entry === null)
            continue;
        const release = entry;
        if (release.draft === true || release.prerelease === true)
            continue;
        const assets = Array.isArray(release.assets) ? release.assets : [];
        const candidates = releaseVersions(release);
        if (candidates.length === 0)
            continue;
        const first = candidates[0];
        if (first === undefined)
            continue;
        let version = first;
        for (const candidate of candidates) {
            const compared = compareVersions(candidate, version);
            if (compared !== null && compared > 0)
                version = candidate;
        }
        if (best !== null) {
            const compared = compareVersions(version, best.version);
            if (compared !== null && compared < 0)
                continue;
            if (compared === 0 && best.url !== null)
                continue;
        }
        let url = null;
        for (const asset of assets) {
            if (versionFromAsset(asset.name) === version) {
                url = githubUrl(asset.browser_download_url);
                if (url !== null)
                    break;
            }
        }
        if (url === null)
            url = githubUrl(release.html_url);
        best = { version, url };
    }
    return best === null ? null : { latest: best.version, url: best.url };
}
class UpdateService {
    local;
    dataDir;
    fetchImpl;
    now;
    everyMs;
    backoffMs;
    timeoutMs;
    cacheFile;
    cache;
    notesCache = new Map();
    checking = false;
    error;
    inFlight = null;
    constructor(options) {
        this.local = normalizeVersion(options.local) ?? '0.0.0';
        this.dataDir = options.dataDir;
        this.fetchImpl = options.fetch ?? (typeof globalThis.fetch === 'function' ? globalThis.fetch : undefined);
        this.now = options.now ?? (() => Date.now());
        this.everyMs = options.everyMs ?? CHECK_EVERY_MS;
        this.backoffMs = options.backoffMs ?? FAIL_BACKOFF_MS;
        this.timeoutMs = options.timeoutMs ?? TIMEOUT_MS;
        this.cacheFile = options.cacheFile ?? join(options.dataDir, CACHE_FILE);
        this.cache = readCache(this.cacheFile);
    }
    status() {
        const latest = this.cache.latest ?? null;
        const compared = latest === null ? null : compareVersions(this.local, latest);
        let state = 'unknown';
        if (latest !== null && compared !== null)
            state = compared < 0 ? 'available' : 'current';
        else if (this.error !== undefined)
            state = 'error';
        return {
            state,
            local: this.local,
            latest,
            url: this.cache.url ?? null,
            checkedAt: this.cache.checkedAt ?? null,
            checking: this.checking,
            dismissed: latest !== null && this.cache.dismissedVersion === latest,
            ...(this.error === undefined ? {} : { error: this.error }),
        };
    }
    check(force = false) {
        if (this.inFlight !== null)
            return this.inFlight;
        const checkedAt = this.cache.checkedAt === undefined ? Number.NaN : Date.parse(this.cache.checkedAt);
        const attemptedAt = this.cache.attemptedAt === undefined ? Number.NaN : Date.parse(this.cache.attemptedAt);
        if (!force) {
            if (Number.isFinite(checkedAt) && this.now() - checkedAt < this.everyMs) {
                return Promise.resolve(this.status());
            }
            const failedLast = Number.isFinite(attemptedAt) && (!Number.isFinite(checkedAt) || attemptedAt > checkedAt);
            if (failedLast && this.now() - attemptedAt < this.backoffMs) {
                return Promise.resolve(this.status());
            }
        }
        if (this.fetchImpl === undefined) {
            this.error = 'fetch-unavailable';
            return Promise.resolve(this.status());
        }
        this.checking = true;
        this.error = undefined;
        this.inFlight = this.fetchLatest().finally(() => {
            this.checking = false;
            this.inFlight = null;
        });
        return this.inFlight;
    }
    dismiss(version) {
        const raw = typeof version === 'string' ? version.trim() : '';
        if (raw === '') {
            delete this.cache.dismissedVersion;
            this.persist();
            return this.status();
        }
        const normalized = normalizeVersion(raw);
        if (normalized === null)
            return this.status();
        this.cache.dismissedVersion = normalized;
        this.persist();
        return this.status();
    }
    async getNotes(version) {
        const normalized = normalizeVersion(version);
        if (normalized === null)
            return { version: '', notes: null, url: null, error: 'bad-version' };
        const cached = this.notesCache.get(normalized);
        if (cached !== undefined)
            return cached;
        const result = await this.fetchNotes(normalized);
        if (result.error === undefined)
            this.notesCache.set(normalized, result);
        return result;
    }
    succeeded(latest, url) {
        this.cache.latest = latest;
        this.cache.url = url ?? undefined;
        this.cache.checkedAt = safeIso(this.now());
        delete this.cache.attemptedAt;
        this.error = undefined;
        this.persist();
        return this.status();
    }
    failed(error) {
        this.cache.attemptedAt = safeIso(this.now());
        this.error = error;
        this.persist();
        return this.status();
    }
    async getJson(url, headers) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), this.timeoutMs);
        try {
            const response = await this.fetchImpl(url, { headers, signal: controller.signal });
            if (!response.ok)
                throw new Error(`http-${response.status}`);
            return await response.json();
        }
        finally {
            clearTimeout(timer);
        }
    }
    async fetchLatest() {
        let lastError = 'check-failed';
        const headers = { accept: 'application/json', 'user-agent': `${PACKAGE}-updater` };
        for (const registry of REGISTRIES) {
            try {
                const body = await this.getJson(`${registry}/${PACKAGE}/latest`, headers);
                const record = typeof body === 'object' && body !== null ? body : {};
                const version = normalizeVersion(record.version);
                if (version === null) {
                    lastError = 'bad-payload';
                    continue;
                }
                return this.succeeded(version, tarballUrl(registry, version));
            }
            catch (error) {
                lastError = errorCode(error);
            }
        }
        return this.fetchFromGithub(lastError);
    }
    async fetchFromGithub(fallbackError) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), this.timeoutMs);
        const headers = {
            accept: 'application/vnd.github+json',
            'user-agent': `${PACKAGE}-updater`,
            'x-github-api-version': '2022-11-28',
        };
        if (this.cache.etag !== undefined)
            headers['if-none-match'] = this.cache.etag;
        try {
            const response = await this.fetchImpl(RELEASES_URL, { headers, signal: controller.signal });
            if (response.status === 304) {
                this.cache.checkedAt = safeIso(this.now());
                delete this.cache.attemptedAt;
                this.error = undefined;
                this.persist();
                return this.status();
            }
            if (!response.ok)
                throw new Error(`http-${response.status}`);
            const body = await response.json();
            if (!Array.isArray(body))
                return this.failed('bad-payload');
            const picked = pickRelease(body);
            if (picked === null) {
                this.cache.checkedAt = safeIso(this.now());
                delete this.cache.attemptedAt;
                this.error = undefined;
                this.persist();
                return this.status();
            }
            const etag = response.headers?.get('etag');
            if (typeof etag === 'string' && etag !== '')
                this.cache.etag = etag;
            return this.succeeded(picked.latest, picked.url);
        }
        catch (error) {
            const code = errorCode(error);
            const reason = fallbackError === 'bad-payload' ? fallbackError : code === 'check-failed' ? fallbackError : code;
            return this.failed(reason);
        }
        finally {
            clearTimeout(timer);
        }
    }
    async fetchNotes(version) {
        if (this.fetchImpl === undefined)
            return { version, notes: null, url: null, error: 'fetch-unavailable' };
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), this.timeoutMs);
        const headers = {
            accept: 'application/vnd.github+json',
            'user-agent': `${PACKAGE}-updater`,
            'x-github-api-version': '2022-11-28',
        };
        try {
            const response = await this.fetchImpl(RELEASES_URL, { headers, signal: controller.signal });
            if (!response.ok)
                throw new Error(`http-${response.status}`);
            const body = await response.json();
            if (!Array.isArray(body))
                throw new Error('bad-payload');
            for (const entry of body) {
                if (typeof entry !== 'object' || entry === null)
                    continue;
                const release = entry;
                if (!releaseVersions(release).includes(version))
                    continue;
                const raw = typeof release.body === 'string' ? release.body.replace(/\r\n/g, '\n').trim() : '';
                return {
                    version,
                    notes: raw === '' ? null : raw.slice(0, MAX_NOTES),
                    url: githubUrl(release.html_url),
                };
            }
            return { version, notes: null, url: null };
        }
        catch (error) {
            const code = error instanceof Error && error.message === 'bad-payload' ? 'bad-payload' : errorCode(error);
            return { version, notes: null, url: null, error: code };
        }
        finally {
            clearTimeout(timer);
        }
    }
    persist() {
        try {
            mkdirSync(this.dataDir, { recursive: true });
            writeFileSync(this.cacheFile, `${JSON.stringify(this.cache, null, 2)}\n`, 'utf8');
        }
        catch {
        }
    }
}
export function createUpdateService(options) {
    return new UpdateService(options);
}
