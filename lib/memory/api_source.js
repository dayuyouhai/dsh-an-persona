import { mkdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { writeFileAtomic } from './vector/source.js';
export function slugOf(input) {
    return createHash('sha1')
        .update(`${input.name}\u0000${input.baseUrl}`)
        .digest('hex')
        .slice(0, 8);
}
const sourcesFile = (stateDir) => `${stateDir}/api-sources.json`;
const secretsFile = (stateDir) => `${stateDir}/api-secrets.json`;
function readAll(stateDir) {
    try {
        const raw = JSON.parse(readFileSync(sourcesFile(stateDir), 'utf8'));
        if (!Array.isArray(raw))
            return [];
        return raw.filter((item) => {
            if (typeof item !== 'object' || item === null)
                return false;
            const row = item;
            return typeof row['slug'] === 'string' && typeof row['baseUrl'] === 'string' && typeof row['model'] === 'string';
        });
    }
    catch {
        return [];
    }
}
function writeAll(stateDir, rows) {
    mkdirSync(stateDir, { recursive: true });
    writeFileAtomic(sourcesFile(stateDir), JSON.stringify(rows, null, 2));
}
export function listApiSources(stateDir) {
    const rows = readAll(stateDir);
    const keys = readKeys(stateDir);
    return rows.map((row) => ({
        slug: row.slug,
        name: row.name,
        baseUrl: row.baseUrl,
        model: row.model,
        ...(row.apiKeyEnv === undefined ? {} : { keyRef: row.apiKeyEnv }),
        dim: row.dim,
        probeState: row.probe.state,
        ...(row.probe.reason === undefined ? {} : { probeReason: row.probe.reason }),
        hasKey: keys.has(row.slug),
    }));
}
export function findApiSource(stateDir, slug) {
    return listApiSources(stateDir).find((row) => row.slug === slug);
}
function readKeys(stateDir) {
    try {
        const raw = JSON.parse(readFileSync(secretsFile(stateDir), 'utf8'));
        if (typeof raw !== 'object' || raw === null)
            return new Map();
        const out = new Map();
        for (const [slug, key] of Object.entries(raw)) {
            if (typeof key === 'string' && key !== '')
                out.set(slug, key);
        }
        return out;
    }
    catch {
        return new Map();
    }
}
function writeKeys(stateDir, keys) {
    mkdirSync(stateDir, { recursive: true });
    const raw = {};
    for (const [slug, key] of keys)
        raw[slug] = key;
    writeFileAtomic(secretsFile(stateDir), JSON.stringify(raw, null, 2));
}
export function getApiKey(stateDir, slug) {
    return readKeys(stateDir).get(slug);
}
export function setApiKey(stateDir, slug, key) {
    const keys = readKeys(stateDir);
    if (key.trim() === '')
        keys.delete(slug);
    else
        keys.set(slug, key.trim());
    writeKeys(stateDir, keys);
}
export function deleteApiSource(stateDir, slug) {
    const rows = readAll(stateDir);
    const next = rows.filter((row) => row.slug !== slug);
    if (next.length === rows.length)
        return false;
    writeAll(stateDir, next);
    const keys = readKeys(stateDir);
    if (keys.delete(slug))
        writeKeys(stateDir, keys);
    return true;
}
function readCredentialRef(name) {
    try {
        const file = join(homedir(), '.dsh', '.credentials.yaml');
        const text = readFileSync(file, 'utf8');
        let inRefs = false;
        for (const line of text.split(/\r?\n/u)) {
            if (/^refs:\s*$/u.test(line)) {
                inRefs = true;
                continue;
            }
            if (inRefs && /^\S/u.test(line))
                inRefs = false;
            if (!inRefs)
                continue;
            const matched = /^\s{2}([A-Za-z0-9_.-]+):\s*(.+?)\s*$/u.exec(line);
            const value = matched?.[2];
            if (matched !== null && matched[1] === name && value !== undefined && value !== '') {
                return value.replace(/^['"]|['"]$/gu, '');
            }
        }
        return undefined;
    }
    catch {
        return undefined;
    }
}
export function resolveKeyRef(name) {
    const ref = typeof name === 'string' ? name.trim() : '';
    if (ref === '')
        return undefined;
    const fromEnv = process.env[ref];
    if (typeof fromEnv === 'string' && fromEnv.trim() !== '')
        return fromEnv.trim();
    return readCredentialRef(ref);
}
export async function probeApiSource(baseUrl, model, key, fetchImpl = fetch) {
    const headers = { 'content-type': 'application/json' };
    if (key !== undefined && key !== '')
        headers['authorization'] = `Bearer ${key}`;
    try {
        const response = await fetchImpl(`${baseUrl.replace(/\/+$/u, '')}/embeddings`, {
            method: 'POST',
            headers,
            body: JSON.stringify({ model, input: '探活' }),
        });
        if (!response.ok)
            return { ok: false, dim: 0, reason: `HTTP ${response.status}` };
        const payload = (await response.json());
        const embedding = payload.data?.[0]?.embedding;
        if (!Array.isArray(embedding) || embedding.length === 0 || embedding.some((v) => typeof v !== 'number')) {
            return { ok: false, dim: 0, reason: '响应缺少 data[0].embedding 浮点数组' };
        }
        return { ok: true, dim: embedding.length };
    }
    catch (error) {
        return { ok: false, dim: 0, reason: error instanceof Error ? error.message : String(error) };
    }
}
export async function saveApiSource(stateDir, input, fetchImpl = fetch) {
    const rows = readAll(stateDir);
    const slug = slugOf(input);
    const now = new Date().toISOString();
    const existing = rows.find((row) => row.slug === slug);
    const explicit = input.key?.trim();
    const keyRef = input.apiKeyEnv?.trim() || existing?.apiKeyEnv;
    const key = explicit !== undefined && explicit !== ''
        ? explicit
        : (existing === undefined ? undefined : getApiKey(stateDir, slug)) ?? resolveKeyRef(keyRef);
    const probe = await probeApiSource(input.baseUrl, input.model, key, fetchImpl);
    const record = {
        slug,
        name: input.name.trim() || input.model,
        baseUrl: input.baseUrl.trim(),
        model: input.model.trim(),
        ...(keyRef === undefined || keyRef === '' ? {} : { apiKeyEnv: keyRef }),
        dim: probe.ok ? probe.dim : 0,
        probe: {
            state: probe.ok ? 'ok' : 'failed',
            dim: probe.dim,
            ...(probe.reason === undefined ? {} : { reason: probe.reason }),
            at: now,
        },
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
    };
    if (key !== undefined && explicit !== undefined && explicit !== '')
        setApiKey(stateDir, slug, explicit);
    writeAll(stateDir, existing === undefined ? [...rows, record] : rows.map((row) => (row.slug === slug ? record : row)));
    return {
        slug: record.slug,
        name: record.name,
        baseUrl: record.baseUrl,
        model: record.model,
        ...(record.apiKeyEnv === undefined ? {} : { keyRef: record.apiKeyEnv }),
        dim: record.dim,
        probeState: record.probe.state,
        ...(record.probe.reason === undefined ? {} : { probeReason: record.probe.reason }),
        hasKey: getApiKey(stateDir, slug) !== undefined,
    };
}
export async function reProbeApiSource(stateDir, slug, fetchImpl = fetch) {
    const row = readAll(stateDir).find((item) => item.slug === slug);
    if (row === undefined)
        return undefined;
    const key = getApiKey(stateDir, slug) ?? resolveKeyRef(row.apiKeyEnv);
    const probe = await probeApiSource(row.baseUrl, row.model, key, fetchImpl);
    row.probe = { state: probe.ok ? 'ok' : 'failed', dim: probe.dim, ...(probe.reason === undefined ? {} : { reason: probe.reason }), at: new Date().toISOString() };
    row.dim = probe.ok ? probe.dim : 0;
    writeAll(stateDir, readAll(stateDir).map((item) => (item.slug === slug ? row : item)));
    return findApiSource(stateDir, slug);
}
export function createApiEmbedder(baseUrl, model, dim, key, fetchImpl = fetch) {
    let state = 'idle';
    let reason;
    const status = () => {
        if (dim <= 0)
            return { state: 'missing-model', reason: '维度未知（先探活）', dim };
        if (state === 'idle')
            return { state: 'idle', dim };
        return { state, ...(reason === undefined ? {} : { reason }), dim };
    };
    const embed = async (text) => {
        const trimmed = text.trim();
        if (trimmed === '')
            return undefined;
        const headers = { 'content-type': 'application/json' };
        if (key !== undefined && key !== '')
            headers['authorization'] = `Bearer ${key}`;
        try {
            const response = await fetchImpl(`${baseUrl.replace(/\/+$/u, '')}/embeddings`, {
                method: 'POST',
                headers,
                body: JSON.stringify({ model, input: trimmed }),
            });
            if (!response.ok) {
                state = 'error';
                reason = `HTTP ${response.status}`;
                return undefined;
            }
            const payload = (await response.json());
            const values = payload.data?.[0]?.embedding;
            if (!Array.isArray(values) || values.length === 0) {
                state = 'error';
                reason = '响应缺少 data[0].embedding 浮点数组';
                return undefined;
            }
            state = 'ready';
            reason = undefined;
            const vector = new Float32Array(values.map((value) => Number(value)));
            let sum = 0;
            for (const value of vector)
                sum += value * value;
            const norm = Math.sqrt(sum) || 1;
            for (let i = 0; i < vector.length; i += 1)
                vector[i] = (vector[i] ?? 0) / norm;
            return vector;
        }
        catch (error) {
            state = 'error';
            reason = error instanceof Error ? error.message : String(error);
            return undefined;
        }
    };
    return {
        embed,
        status,
        warmup: async () => status(),
        dispose: async () => {
            state = 'idle';
            reason = undefined;
        },
    };
}
