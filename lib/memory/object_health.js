import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { createObjectIndex } from './object_index.js';
import { sourceFingerprint } from './object_source.js';
const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CHECK_MS = 60_000;
const BUILD_STALE_MS = 15 * 60_000;
export class ObjectIndexHealth {
    index;
    source;
    statusPath;
    builder;
    concepts;
    autoBuild;
    now;
    state = 'missing';
    detail = '尚未检查';
    builtAt;
    counts;
    lastCheck = 0;
    childPid;
    constructor(options) {
        this.source = options.source;
        this.index = createObjectIndex(options.out);
        this.statusPath = options.status ?? `${options.out}.status.json`;
        this.builder = options.builder ?? join(PACKAGE_ROOT, 'scripts', 'build-object-index.mjs');
        this.concepts = options.concepts ?? join(PACKAGE_ROOT, 'assets', 'object-concepts.json');
        this.autoBuild = options.autoBuild;
        this.now = options.now ?? Date.now;
        this.dropStaleStatus();
        if (this.autoBuild)
            setImmediate(() => this.ensureFresh(true));
    }
    ensureFresh(force = false) {
        const now = this.now();
        if (!force && now - this.lastCheck < CHECK_MS)
            return;
        this.lastCheck = now;
        const status = this.readStatus();
        if (status?.state === 'building' && this.alive(status.pid)) {
            this.state = 'building';
            this.detail = '后台构建中，本轮继续走普通检索';
            return;
        }
        if (status?.state === 'building' && !this.alive(status.pid)) {
            const age = now - Date.parse(status.startedAt ?? '');
            if (Number.isFinite(age) && age < BUILD_STALE_MS) {
                this.state = 'failed';
                this.detail = '上次构建进程已退出但没有写回结果';
            }
        }
        if (!this.index.ready()) {
            this.state = 'missing';
            this.detail = this.autoBuild ? '索引缺失，已排队构建' : '索引缺失，未开启自动构建';
            if (this.autoBuild)
                this.startBuild();
            return;
        }
        const meta = this.index.meta();
        this.builtAt = meta['built_at'];
        this.counts = countsOf(meta);
        if (meta['source_fingerprint'] === undefined) {
            this.state = 'stale';
            this.detail = '索引没有源指纹，需要重建';
            if (this.autoBuild)
                this.startBuild();
            return;
        }
        if (!existsSync(this.source)) {
            this.state = 'failed';
            this.detail = '源库不存在，对象索引不可用';
            return;
        }
        let current;
        try {
            const db = new DatabaseSync(this.source, { readOnly: true });
            try {
                current = sourceFingerprint(db);
            }
            finally {
                db.close();
            }
        }
        catch (error) {
            this.state = 'failed';
            this.detail = `源库不可读：${error instanceof Error ? error.message : String(error)}`;
            return;
        }
        if (meta['source_fingerprint'] !== current) {
            this.state = 'stale';
            this.detail = '源库已变化，已排队重建';
            if (this.autoBuild)
                this.startBuild();
            return;
        }
        this.state = 'ready';
        this.detail = '已就绪';
    }
    usable() {
        return this.state === 'ready' && this.index.ready();
    }
    view() {
        return {
            state: this.state,
            detail: this.detail,
            ...(this.builtAt === undefined ? {} : { builtAt: this.builtAt }),
            ...(this.counts === undefined ? {} : { counts: this.counts }),
        };
    }
    close() {
        this.index.close();
    }
    startBuild() {
        if (!this.autoBuild || !existsSync(this.builder)) {
            this.state = 'failed';
            this.detail = this.autoBuild ? `构建脚本不存在：${this.builder}` : '未开启自动构建';
            return;
        }
        if (this.childPid !== undefined && this.alive(this.childPid)) {
            this.state = 'building';
            return;
        }
        const status = this.readStatus();
        if (status?.state === 'building' && this.alive(status.pid)) {
            this.state = 'building';
            return;
        }
        mkdirSync(dirname(this.statusPath), { recursive: true });
        this.index.close();
        const args = ['--source', this.source, '--out', this.index.path, '--status', this.statusPath];
        if (existsSync(this.concepts))
            args.push('--concepts', this.concepts);
        const child = spawn(process.execPath, [this.builder, ...args], {
            stdio: 'ignore',
            windowsHide: true,
            detached: true,
        });
        this.childPid = child.pid;
        this.state = 'building';
        this.detail = '后台构建中，本轮继续走普通检索';
        this.writeStatus({ state: 'building', pid: child.pid, startedAt: new Date(this.now()).toISOString(), source: this.source, out: this.index.path });
        child.on('error', (error) => {
            this.state = 'failed';
            this.detail = `构建启动失败：${error.message}`;
            this.writeStatus({ state: 'failed', error: error.message, at: new Date(this.now()).toISOString(), source: this.source, out: this.index.path });
        });
        child.on('exit', (code) => {
            this.childPid = undefined;
            this.lastCheck = 0;
            if (code !== 0) {
                this.state = 'failed';
                this.detail = `构建进程退出码 ${String(code)}`;
            }
        });
        child.unref();
    }
    readStatus() {
        const status = readStatusFile(this.statusPath);
        if (status === undefined)
            return undefined;
        if (typeof status.out === 'string' && status.out !== '' && resolve(status.out) !== resolve(this.index.path))
            return undefined;
        return status;
    }
    dropStaleStatus() {
        const current = resolve(this.index.path);
        const legacy = join(dirname(this.statusPath), 'object_index.status.json');
        for (const file of new Set([legacy, this.statusPath])) {
            if (!existsSync(file))
                continue;
            const status = readStatusFile(file);
            if (status === undefined)
                continue;
            const drop = file !== this.statusPath
                ? true
                : (typeof status.out === 'string' && status.out !== ''
                    ? resolve(status.out) !== current
                    : status.state !== 'building');
            if (!drop)
                continue;
            try {
                rmSync(file, { force: true });
            }
            catch {
            }
        }
    }
    writeStatus(value) {
        const tmp = `${this.statusPath}.tmp-${process.pid}`;
        try {
            writeFileSync(tmp, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
            renameSync(tmp, this.statusPath);
        }
        catch {
        }
    }
    alive(pid) {
        if (pid === undefined || pid <= 0)
            return false;
        try {
            process.kill(pid, 0);
            return true;
        }
        catch {
            return false;
        }
    }
}
function readStatusFile(path) {
    try {
        return JSON.parse(readFileSync(path, 'utf8'));
    }
    catch {
        return undefined;
    }
}
function countsOf(meta) {
    const out = {};
    for (const key of ['objects', 'members', 'aliases', 'anchors', 'content_dates', 'object_chunks', 'concept_terms']) {
        const value = Number(meta[key]);
        if (Number.isFinite(value))
            out[key] = value;
    }
    return out;
}
