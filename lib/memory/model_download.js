import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { Unzip, UnzipInflate, UnzipPassThrough } from 'fflate';
import { createModelAssets } from './model_assets.js';
import { downloadPlansOf, MODEL_RELEASES } from './model_files.js';
import { vectorRoot as defaultVectorRoot, MODEL_KINDS } from './model_paths.js';
export const DOWNLOAD_STATES = ['queued', 'downloading', 'verifying', 'installing', 'ready', 'paused', 'cancelled', 'failed'];
const TOTAL_TIMEOUT_MS = 30 * 60_000;
const PERSIST_INTERVAL_MS = 500;
function totalBytes(rel) {
    return rel.files.reduce((sum, file) => sum + file.bytes, 0);
}
function downloadDirOf(root, kind) {
    return join(root, '.downloads', kind);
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
    const root = deps.root ?? defaultVectorRoot();
    const releases = deps.catalog ?? MODEL_RELEASES;
    const fetchImpl = deps.fetchImpl ?? fetch;
    const now = deps.now ?? (() => Date.now());
    const tasks = new Map();
    const controllers = new Map();
    let persistTimer;
    const stateFile = () => statePathOf(root);
    const downloadDir = (kind) => downloadDirOf(root, kind);
    function persistNow() {
        const path = stateFile();
        if (path === '')
            return;
        const out = {};
        for (const kind of MODEL_KINDS) {
            const task = tasks.get(kind);
            if (task !== undefined)
                out[kind] = task;
        }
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
    function patch(kind, value) {
        const current = tasks.get(kind);
        const next = {
            kind,
            state: 'queued',
            bytesDone: 0,
            bytesTotal: totalBytes(releases[kind]),
            speedBps: 0,
            startedAt: new Date(now()).toISOString(),
            updatedAt: new Date(now()).toISOString(),
            ...(current ?? {}),
            ...value,
        };
        tasks.set(kind, next);
        schedulePersist();
        return next;
    }
    async function fetchFile(kind, spec, url, task, dir, signal) {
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
        if (offset > 0) {
            const contentRange = response.headers.get('content-range') ?? '';
            const match = /^bytes\s+(\d+)-/iu.exec(contentRange);
            const start = match === null ? undefined : Number(match[1]);
            const appendable = response.status === 206
                ? (start === undefined || start === offset)
                : start === offset;
            if (!appendable) {
                rmSync(part, { force: true });
                offset = 0;
            }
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
                patch(kind, { bytesDone: done, speedBps: Math.round(((done - lastBytes) * 1000) / delta) });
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
    function resumeBytes(rel, plan, dir) {
        if (plan.kind === 'zip') {
            const dest = join(dir, rel.zip.name);
            if (existsSync(dest) && statSync(dest).size === rel.zip.bytes)
                return rel.zip.bytes;
            const part = `${dest}.part`;
            return existsSync(part) ? Math.min(statSync(part).size, rel.zip.bytes) : 0;
        }
        let done = 0;
        for (const item of plan.files) {
            const dest = join(dir, item.file.name);
            if (existsSync(dest) && statSync(dest).size === item.file.bytes)
                done += item.file.bytes;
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
    function plansOf(rel, sourceId) {
        const all = downloadPlansOf(rel);
        if (sourceId === undefined)
            return all;
        const first = all.filter((plan) => plan.id === sourceId);
        if (first.length === 0)
            return [];
        return [...first, ...all.filter((plan) => plan.id !== sourceId)];
    }
    async function runPlans(kind, controller, sourceId) {
        const rel = releases[kind];
        const plans = plansOf(rel, sourceId);
        const dir = downloadDir(kind);
        mkdirSync(dir, { recursive: true });
        const install = deps.install ?? (async (next, staging) => {
            const assets = createModelAssets({ vectors: deps.vectors, root, ...(deps.factAudit === undefined ? {} : { factAudit: deps.factAudit }) });
            return assets.installFromDir(next, staging);
        });
        let lastError;
        for (const plan of plans) {
            if (controller.signal.aborted)
                throw new Error('cancelled');
            const total = plan.kind === 'zip' ? rel.zip.bytes : totalBytes(rel);
            const start = patch(kind, {
                state: 'downloading',
                bytesDone: resumeBytes(rel, plan, dir),
                bytesTotal: total,
                speedBps: 0,
                source: plan.label,
            });
            try {
                if (plan.kind === 'zip') {
                    if (plan.zipUrl === undefined)
                        throw new Error('not-configured');
                    const zipPath = await fetchFile(kind, rel.zip, plan.zipUrl, start, dir, controller.signal);
                    patch(kind, { state: 'installing', bytesDone: total });
                    const staging = join(dir, 'unzip');
                    rmSync(staging, { recursive: true, force: true });
                    await unzipToDir(zipPath, staging, controller.signal);
                    const result = await install(kind, staging);
                    if (!result.ok)
                        throw new Error(result.error ?? 'install-failed');
                }
                else {
                    let done = start.bytesDone;
                    for (const item of plan.files) {
                        const before = existsSync(join(dir, item.file.name)) && statSync(join(dir, item.file.name)).size === item.file.bytes
                            ? item.file.bytes
                            : 0;
                        await fetchFile(kind, item.file, item.url, start, dir, controller.signal);
                        done += item.file.bytes - before;
                        patch(kind, { bytesDone: done });
                    }
                    patch(kind, { state: 'verifying', bytesDone: total });
                    const result = await install(kind, dir);
                    if (!result.ok)
                        throw new Error(result.error ?? 'install-failed');
                }
                patch(kind, { state: 'ready', bytesDone: total, speedBps: 0 });
                rmSync(dir, { recursive: true, force: true });
                return;
            }
            catch (error) {
                if (controller.signal.aborted)
                    throw new Error('cancelled');
                lastError = error instanceof Error ? error : new Error(String(error));
            }
        }
        throw lastError ?? new Error('not-configured');
    }
    async function run(kind, controller, sourceId) {
        try {
            await runPlans(kind, controller, sourceId);
        }
        catch (error) {
            if (!tasks.has(kind))
                return;
            const message = error instanceof Error ? error.message : String(error);
            if (message === 'cancelled' || controller.signal.aborted)
                patch(kind, { state: 'cancelled', speedBps: 0 });
            else
                patch(kind, { state: 'failed', speedBps: 0, reason: message });
        }
        finally {
            controllers.delete(kind);
            persistNow();
        }
    }
    return {
        status() {
            const out = {};
            for (const kind of MODEL_KINDS) {
                const task = tasks.get(kind);
                if (task !== undefined)
                    out[kind] = { ...task };
            }
            return out;
        },
        async start(kind, source) {
            if (!MODEL_KINDS.includes(kind))
                return { ok: false, error: 'bad-model-kind' };
            const rel = releases[kind];
            const plans = plansOf(rel, source);
            if (plans.length === 0)
                return { ok: false, error: source === undefined ? 'not-configured' : 'bad-source' };
            const current = tasks.get(kind);
            if (current !== undefined && ['queued', 'downloading', 'verifying', 'installing'].includes(current.state)) {
                return { ok: true, task: { ...current } };
            }
            const first = plans[0];
            if (first === undefined)
                return { ok: false, error: 'not-configured' };
            const controller = new AbortController();
            controllers.set(kind, controller);
            const task = patch(kind, {
                state: 'queued',
                bytesDone: 0,
                bytesTotal: first.kind === 'zip' ? rel.zip.bytes : totalBytes(rel),
                speedBps: 0,
                startedAt: new Date(now()).toISOString(),
                reason: undefined,
                source: first.label,
            });
            void run(kind, controller, source);
            return { ok: true, task: { ...task } };
        },
        cancel(kind) {
            const controller = controllers.get(kind);
            if (controller === undefined)
                return false;
            controller.abort();
            return true;
        },
        clear(kind) {
            const controller = controllers.get(kind);
            if (controller !== undefined)
                controller.abort();
            controllers.delete(kind);
            const removed = tasks.delete(kind);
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
                for (const kind of MODEL_KINDS) {
                    const raw = stored[kind];
                    if (typeof raw !== 'object' || raw === null)
                        continue;
                    const task = raw;
                    if (task.state === 'downloading' || task.state === 'verifying' || task.state === 'installing' || task.state === 'queued') {
                        tasks.set(kind, { ...task, state: 'paused', speedBps: 0, updatedAt: new Date(now()).toISOString() });
                    }
                    else {
                        tasks.set(kind, task);
                    }
                }
            }
            catch {
            }
        },
    };
}
export function hasPartial(root, kind) {
    const dir = downloadDirOf(root, kind);
    try {
        return readdirSync(dir).some((name) => name.endsWith('.part'));
    }
    catch {
        return false;
    }
}
