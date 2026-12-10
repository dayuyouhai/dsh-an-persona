import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { Unzip, UnzipInflate, UnzipPassThrough } from 'fflate';
import { createModelAssets } from './model_assets.js';
import { sourceOfRelease, downloadUrlOf, downloadAssetBase, MODEL_RELEASES, releaseOf } from './model_files.js';
import { modelsRoot as defaultModelsRoot, MODEL_KINDS } from './model_paths.js';
export const DOWNLOAD_STATES = ['queued', 'downloading', 'verifying', 'installing', 'ready', 'paused', 'cancelled', 'failed'];
const TOTAL_TIMEOUT_MS = 30 * 60_000;
const PERSIST_INTERVAL_MS = 500;
function totalBytes(rel) {
    return rel.files.reduce((sum, file) => sum + file.bytes, 0);
}
function downloadDirOf(root, key) {
    return join(root, '.downloads', key);
}
function statePathOf(root) {
    return join(root, '.state', 'download.json');
}
async function sha256File(path) {
    const hash = createHash('sha256');
    await pipeline(createReadStream(path), hash);
    return hash.digest('hex');
}
function writeJsonAtomic(path, value) {
    mkdirSync(dirname(path), { recursive: true });
    const tmp = `${path}.tmp`;
    writeFileSync(tmp, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
    renameSync(tmp, path);
}
export function createModelDownloader(deps) {
    const root = deps.root ?? defaultModelsRoot();
    const releases = deps.catalog ?? MODEL_RELEASES;
    const fetchImpl = deps.fetchImpl ?? fetch;
    const now = deps.now ?? (() => Date.now());
    const tasks = new Map();
    const controllers = new Map();
    let persistTimer;
    const stateFile = () => statePathOf(root);
    const downloadDir = (key) => downloadDirOf(root, key);
    const taskKeyOf = (kind, releaseId) => kind === 'fact' ? 'fact' : releaseId ?? releases.vector[0]?.id ?? 'vector';
    function releaseFor(kind, releaseId) {
        if (kind === 'fact')
            return releases.fact;
        return releaseId === undefined ? releases.vector[0] : releaseOf(kind, releaseId);
    }
    function persistNow() {
        const path = stateFile();
        if (path === '')
            return;
        const out = {};
        for (const [key, task] of tasks)
            out[key] = task;
        try {
            writeJsonAtomic(path, { tasks: out });
        }
        catch {
        }
    }
    function schedulePersist() {
        if (persistTimer !== undefined)
            return;
        persistTimer = setTimeout(() => {
            persistTimer = undefined;
            persistNow();
        }, PERSIST_INTERVAL_MS);
        persistTimer.unref?.();
    }
    function patch(key, value) {
        const current = tasks.get(key);
        const next = {
            kind: 'vector',
            key,
            state: 'queued',
            bytesDone: 0,
            bytesTotal: 0,
            speedBps: 0,
            startedAt: new Date(now()).toISOString(),
            updatedAt: new Date(now()).toISOString(),
            ...(current ?? {}),
            ...value,
        };
        tasks.set(key, next);
        schedulePersist();
        return next;
    }
    async function fetchFile(key, spec, url, task, dir, signal) {
        mkdirSync(dir, { recursive: true });
        const dest = join(dir, spec.name);
        const part = `${dest}.part`;
        if (existsSync(dest) && statSync(dest).size === spec.bytes && await sha256File(dest) === spec.sha256)
            return dest;
        if (existsSync(dest))
            rmSync(dest, { force: true });
        let offset = existsSync(part) ? statSync(part).size : 0;
        if (offset > spec.bytes) {
            rmSync(part, { force: true });
            offset = 0;
        }
        if (offset === spec.bytes) {
            if (await sha256File(part) === spec.sha256) {
                renameSync(part, dest);
                return dest;
            }
            rmSync(part, { force: true });
            offset = 0;
        }
        let response;
        try {
            response = await fetchImpl(url, {
                headers: offset > 0 ? { range: `bytes=${offset}-` } : {},
                signal: AbortSignal.any([signal, AbortSignal.timeout(TOTAL_TIMEOUT_MS)]),
            });
        }
        catch (error) {
            throw new Error(signal.aborted ? 'cancelled' : `network:${error instanceof Error ? error.message : String(error)}`);
        }
        if (!response.ok)
            throw new Error(`http-${response.status}`);
        if (offset > 0 && response.status !== 206) {
            rmSync(part, { force: true });
            offset = 0;
        }
        if (response.body === null)
            throw new Error('empty-body');
        const expected = spec.bytes - offset;
        let received = 0;
        let lastAt = now();
        let lastBytes = task.bytesDone;
        const out = createWriteStream(part, { flags: offset > 0 ? 'a' : 'w' });
        const body = Readable.fromWeb(response.body);
        body.on('data', (chunk) => {
            received += chunk.byteLength;
            const stamp = now();
            if (stamp - lastAt >= 500) {
                const delta = stamp - lastAt;
                const done = task.bytesDone + received;
                patch(key, { bytesDone: done, speedBps: Math.round(((done - lastBytes) * 1000) / delta) });
                lastAt = stamp;
                lastBytes = done;
            }
        });
        try {
            await pipeline(body, out);
        }
        catch (error) {
            throw new Error(signal.aborted ? 'cancelled' : `network:${error instanceof Error ? error.message : String(error)}`);
        }
        if (received !== expected)
            throw new Error(`incomplete:${received}/${expected}`);
        const digest = await sha256File(part);
        if (digest !== spec.sha256) {
            rmSync(part, { force: true });
            throw new Error('checksum-mismatch');
        }
        renameSync(part, dest);
        return dest;
    }
    function resumeBytes(rel, source, dir) {
        if (source === 'zip') {
            const dest = join(dir, rel.zip.name);
            if (existsSync(dest) && statSync(dest).size === rel.zip.bytes)
                return rel.zip.bytes;
            const part = `${dest}.part`;
            return existsSync(part) ? Math.min(statSync(part).size, rel.zip.bytes) : 0;
        }
        let done = 0;
        for (const file of rel.files) {
            const dest = join(dir, file.name);
            if (existsSync(dest) && statSync(dest).size === file.bytes)
                done += file.bytes;
        }
        return done;
    }
    async function unzipToDir(zipPath, dir, signal) {
        mkdirSync(dir, { recursive: true });
        const seen = new Set();
        const sinks = [];
        const gates = [];
        let failure;
        const unzipper = new Unzip((file) => {
            const raw = file.name.replace(/\\/gu, '/');
            if (raw.endsWith('/'))
                return;
            const name = basename(raw);
            if (name === '' || name.startsWith('.') || !/^[A-Za-z0-9._-]+$/u.test(name)) {
                failure ??= new Error(`bad-entry:${file.name}`);
                return;
            }
            if (name.endsWith('.onnx.data')) {
                failure ??= new Error('external-weights');
                return;
            }
            if (seen.has(name)) {
                failure ??= new Error(`duplicate-entry:${name}`);
                return;
            }
            seen.add(name);
            const out = createWriteStream(join(dir, name));
            const closed = new Promise((done) => { out.once('close', () => done()); });
            sinks.push(closed);
            out.on('error', (error) => { failure ??= error; });
            file.ondata = (err, chunk, final) => {
                if (err !== null) {
                    failure ??= err;
                    return;
                }
                if (chunk.byteLength > 0 && !out.write(Buffer.from(chunk))) {
                    gates.push(new Promise((resolve) => {
                        const onDrain = () => { resolve(); };
                        out.once('drain', onDrain);
                        void closed.then(() => { out.off('drain', onDrain); resolve(); });
                    }));
                }
                if (final)
                    out.end();
            };
            file.start();
        });
        unzipper.register(UnzipPassThrough);
        unzipper.register(UnzipInflate);
        for await (const chunk of createReadStream(zipPath)) {
            if (failure !== undefined)
                throw failure;
            if (signal.aborted)
                throw new Error('cancelled');
            if (gates.length > 0) {
                await Promise.all(gates);
                gates.length = 0;
            }
            unzipper.push(chunk, false);
        }
        unzipper.push(new Uint8Array(0), true);
        if (gates.length > 0)
            await Promise.all(gates);
        await Promise.all(sinks);
        if (failure !== undefined)
            throw failure;
        if (seen.size === 0)
            throw new Error('empty-zip');
    }
    const defaultVerify = async (kind, stagingDir, releaseId) => {
        const assets = createModelAssets({
            vectors: deps.vectors,
            root: join(root, 'vector', 'model'),
            ...(deps.factAudit === undefined ? {} : { factAudit: deps.factAudit }),
            ...(deps.activeSourceId === undefined ? {} : { activeSourceId: deps.activeSourceId }),
        });
        return assets.installFromDir(kind, stagingDir, 'released', releaseId);
    };
    async function run(key, rel, mirrorId, controller) {
        const kind = rel.kind;
        const source = sourceOfRelease(rel, mirrorId);
        const dir = downloadDir(key);
        mkdirSync(dir, { recursive: true });
        const total = source === 'zip' ? rel.zip.bytes : totalBytes(rel);
        const start = patch(key, { kind, state: 'downloading', bytesDone: resumeBytes(rel, source, dir), bytesTotal: total, speedBps: 0 });
        try {
            const mirror = rel.mirrors.find((item) => item.id === mirrorId) ??
                rel.mirrors.find((item) => item.zipUrl !== undefined || item.assetBase !== undefined);
            if (source === 'zip') {
                const url = mirror?.zipUrl;
                if (url === undefined || url === '')
                    throw new Error('not-configured');
                const zipPath = await fetchFile(key, rel.zip, url, start, dir, controller.signal);
                patch(key, { state: 'installing', bytesDone: total });
                const staging = join(dir, 'unzip');
                rmSync(staging, { recursive: true, force: true });
                await unzipToDir(zipPath, staging, controller.signal);
                const verify = deps.install ?? defaultVerify;
                const result = await verify(kind, staging, rel.id);
                if (!result.ok)
                    throw new Error(result.error ?? 'install-failed');
            }
            else {
                const base = mirror?.assetBase ?? downloadAssetBase();
                if (base === '')
                    throw new Error('not-configured');
                let done = start.bytesDone;
                for (const file of rel.files) {
                    const url = downloadUrlOf(file.asset, base);
                    if (url === undefined)
                        throw new Error('not-configured');
                    const dest = join(dir, file.name);
                    const before = existsSync(dest) && statSync(dest).size === file.bytes ? file.bytes : 0;
                    await fetchFile(key, file, url, start, dir, controller.signal);
                    done += file.bytes - before;
                    patch(key, { bytesDone: done });
                }
                patch(key, { state: 'verifying', bytesDone: total });
                const verify = deps.install ?? defaultVerify;
                patch(key, { state: 'installing' });
                const result = await verify(kind, dir, rel.id);
                if (!result.ok)
                    throw new Error(result.error ?? 'install-failed');
            }
            patch(key, { state: 'ready', bytesDone: total, speedBps: 0 });
            rmSync(dir, { recursive: true, force: true });
        }
        catch (error) {
            if (!tasks.has(key))
                return;
            const message = error instanceof Error ? error.message : String(error);
            if (message === 'cancelled' || controller.signal.aborted)
                patch(key, { state: 'cancelled', speedBps: 0 });
            else
                patch(key, { state: 'failed', speedBps: 0, reason: message });
        }
        finally {
            controllers.delete(key);
            persistNow();
        }
    }
    return {
        status() {
            const out = {};
            for (const [key, task] of tasks)
                out[key] = { ...task };
            return out;
        },
        async start(kind, releaseId, mirrorId) {
            if (!MODEL_KINDS.includes(kind))
                return { ok: false, error: 'bad-model-kind' };
            const rel = releaseFor(kind, releaseId);
            if (rel === undefined)
                return { ok: false, error: 'unknown-release' };
            const key = taskKeyOf(kind, releaseId);
            const source = sourceOfRelease(rel, mirrorId);
            if (source === 'none')
                return { ok: false, error: 'not-configured' };
            const current = tasks.get(key);
            if (current !== undefined && ['queued', 'downloading', 'verifying', 'installing'].includes(current.state)) {
                return { ok: true, task: { ...current } };
            }
            const controller = new AbortController();
            controllers.set(key, controller);
            const task = patch(key, {
                kind,
                state: 'queued',
                bytesDone: 0,
                bytesTotal: source === 'zip' ? rel.zip.bytes : totalBytes(rel),
                speedBps: 0,
                startedAt: new Date(now()).toISOString(),
                reason: undefined,
            });
            void run(key, rel, mirrorId, controller);
            return { ok: true, task: { ...task } };
        },
        cancel(kind, releaseId) {
            const key = taskKeyOf(kind, releaseId);
            const controller = controllers.get(key);
            if (controller === undefined)
                return false;
            controller.abort();
            return true;
        },
        clear(kind, releaseId) {
            const key = taskKeyOf(kind, releaseId);
            const controller = controllers.get(key);
            if (controller !== undefined)
                controller.abort();
            controllers.delete(key);
            const removed = tasks.delete(key);
            if (removed)
                persistNow();
            return removed;
        },
        restore() {
            const path = stateFile();
            if (path === '' || !existsSync(path))
                return;
            try {
                const parsed = JSON.parse(readFileSync(path, 'utf8'));
                const stored = parsed.tasks ?? {};
                for (const [key, raw] of Object.entries(stored)) {
                    if (typeof raw !== 'object' || raw === null)
                        continue;
                    const task = raw;
                    if (task.state === 'downloading' || task.state === 'verifying' || task.state === 'installing' || task.state === 'queued') {
                        tasks.set(key, { ...task, state: 'paused', speedBps: 0, updatedAt: new Date(now()).toISOString() });
                    }
                    else {
                        tasks.set(key, task);
                    }
                }
            }
            catch {
            }
        },
    };
}
export function hasPartial(root, key) {
    const dir = downloadDirOf(root, key);
    try {
        return readdirSync(dir).some((name) => name.endsWith('.part'));
    }
    catch {
        return false;
    }
}
