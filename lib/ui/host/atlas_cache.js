import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { starfieldView } from './starfield.js';
import { headerOf } from './http.js';
import { writeBehavior } from '../../memory/debug_log.js';
const DEFAULT_FRESH_MS = 15_000;
const DEFAULT_STALE_MS = 300_000;
const RETRY_COLD_MS = 400;
const GZIP_MIN_BYTES = 1024;
function acceptsGzip(req) {
    return /\bgzip\b/i.test(headerOf(req, 'accept-encoding') ?? '');
}
function etagOf(json) {
    return `"d-${createHash('sha1').update(json).digest('hex').slice(0, 20)}"`;
}
export function createAtlasCache(deps, options = {}) {
    const freshMs = options.freshMs ?? DEFAULT_FRESH_MS;
    const staleMs = Math.max(freshMs, options.staleMs ?? DEFAULT_STALE_MS);
    const now = options.now ?? (() => Date.now());
    const compute = options.compute ?? (() => starfieldView(deps));
    const schedule = options.schedule ?? ((task) => { setTimeout(task, 0); });
    let entry = null;
    let computing = false;
    let lastComputeMs = 0;
    const sendPayload = (req, res, at, hit, ageMs) => {
        const started = now();
        res.statusCode = 200;
        res.setHeader('content-type', 'application/json; charset=utf-8');
        res.setHeader('cache-control', 'no-cache');
        res.setHeader('etag', at.etag);
        res.setHeader('vary', 'accept-encoding');
        if (at.json.length > GZIP_MIN_BYTES && acceptsGzip(req)) {
            res.setHeader('content-encoding', 'gzip');
            res.end(at.gzip);
        }
        else {
            res.end(at.json);
        }
        options.onTiming?.({ hit, ms: now() - started, ageMs, bytes: at.json.length, etag: at.etag });
    };
    const sendWarming = (req, res, retryAfterMs) => {
        const started = now();
        const body = Buffer.from(JSON.stringify({
            ok: true,
            warming: true,
            retryAfterMs,
            atlas: {
                generatedAt: new Date().toISOString(),
                totals: {},
                galaxies: [],
                empty: true,
                degraded: [],
            },
        }), 'utf8');
        res.statusCode = 200;
        res.setHeader('content-type', 'application/json; charset=utf-8');
        res.setHeader('cache-control', 'no-store');
        if (acceptsGzip(req)) {
            res.setHeader('content-encoding', 'gzip');
            res.end(gzipSync(body, { level: 6 }));
        }
        else {
            res.end(body);
        }
        options.onTiming?.({ hit: 'miss', ms: now() - started, ageMs: 0, bytes: body.length, etag: '' });
    };
    const refresh = () => {
        if (computing)
            return;
        computing = true;
        const started = now();
        schedule(() => {
            void (async () => {
                try {
                    const view = await compute();
                    const json = Buffer.from(JSON.stringify({ ok: true, atlas: view }), 'utf8');
                    entry = {
                        json,
                        gzip: gzipSync(json, { level: 6 }),
                        etag: etagOf(json),
                        at: now(),
                    };
                    lastComputeMs = now() - started;
                    options.onTiming?.({ hit: 'recompute', ms: lastComputeMs, ageMs: 0, bytes: json.length, etag: entry.etag });
                }
                catch {
                }
                finally {
                    computing = false;
                }
            })();
        });
    };
    const handle = (req, res) => {
        const t = now();
        const inm = headerOf(req, 'if-none-match') ?? '';
        const hit = entry;
        if (hit !== null && inm !== '' && inm.split(',').some((tag) => tag.trim() === hit.etag)) {
            res.statusCode = 304;
            res.setHeader('cache-control', 'no-cache');
            res.setHeader('etag', hit.etag);
            res.end();
            options.onTiming?.({ hit: 'fresh', ms: now() - t, ageMs: t - hit.at, bytes: 0, etag: hit.etag });
            return;
        }
        if (hit !== null && t - hit.at <= freshMs) {
            sendPayload(req, res, hit, 'fresh', t - hit.at);
            return;
        }
        if (hit !== null && t - hit.at <= staleMs) {
            refresh();
            sendPayload(req, res, hit, 'stale', t - hit.at);
            return;
        }
        refresh();
        sendWarming(req, res, RETRY_COLD_MS);
    };
    return {
        handle,
        warm: refresh,
        state: () => ({
            cachedAt: entry === null ? null : entry.at,
            etag: entry === null ? '' : entry.etag,
            computing,
            lastComputeMs,
        }),
    };
}
const WARM_DELAY_MS = 8_000;
export function createAtlasCacheFor(deps, options = {}) {
    const cache = createAtlasCache(deps, {
        ...options,
        onTiming: (timing) => {
            if (timing.hit !== 'recompute')
                return;
            writeBehavior(typeof deps.debug?.write === 'function' ? deps.debug : undefined, 'api', {
                name: 'GET /atlas/data(recompute)',
                ok: true,
                status: 200,
                ms: timing.ms,
                detail: `${Math.round(timing.bytes / 1024)}KB etag=${timing.etag}`,
            });
        },
    });
    const timer = setTimeout(() => cache.warm(), WARM_DELAY_MS);
    timer.unref?.();
    return {
        ...cache,
        dispose: () => { clearTimeout(timer); },
    };
}
