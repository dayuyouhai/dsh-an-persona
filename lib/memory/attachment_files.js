import { createHash } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync, unlinkSync, writeSync } from 'node:fs';
import { readFile, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { isTextFile } from '../core/attachment.js';
import { localTimeZone } from '../core/time.js';
export const MAX_EXCERPT_CHARS = 2_000;
const MAX_EXCERPT_BYTES = 4 * 1024 * 1024;
export function textExcerpt(bytes, mime, name) {
    if (bytes.byteLength > MAX_EXCERPT_BYTES || !isTextFile(name, mime))
        return undefined;
    try {
        const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/\r\n?/gu, '\n').trim();
        return text === '' ? undefined : text.slice(0, MAX_EXCERPT_CHARS);
    }
    catch {
        return undefined;
    }
}
export const MAX_FILE_BYTES = 20 * 1024 * 1024;
const ID_PATTERN = /^[0-9a-f]{64}$/;
export function isFileId(value) {
    return ID_PATTERN.test(value);
}
export function safeName(raw) {
    let name = raw
        .replace(/^.*[/\\]/u, '')
        .replace(/[\u0000-\u001f\u007f<>:"|?*]/gu, '')
        .replace(/^[\s.]+|[\s.]+$/gu, '');
    if (name === '' || /^\.+$/u.test(name))
        name = 'file';
    const stem = name.split('.')[0]?.toUpperCase() ?? '';
    if (/^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])$/u.test(stem))
        name = `_${name}`;
    if (name.length > 120) {
        const dot = name.lastIndexOf('.');
        const ext = dot > 0 && name.length - dot <= 12 ? name.slice(dot) : '';
        name = name.slice(0, 120 - ext.length) + ext;
    }
    return name;
}
function zoned(native) {
    const parts = new Intl.DateTimeFormat('sv-SE', {
        timeZone: localTimeZone(),
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
    }).formatToParts(native);
    const get = (type) => parts.find((part) => part.type === type)?.value ?? '00';
    return {
        y: get('year'),
        m: get('month'),
        d: get('day'),
        hms: `${get('hour')}${get('minute')}${get('second')}`,
    };
}
export function createFileStore(db, dataDir, options = {}) {
    const root = join(dataDir, 'files');
    const now = options.now ?? (() => new Date());
    const maxBytes = options.maxBytes ?? MAX_FILE_BYTES;
    const KIND = 'file';
    const metaOf = (id) => {
        if (db === undefined || !isFileId(id))
            return undefined;
        return db.get(KIND, id);
    };
    const metaText = (meta) => [meta.name, meta.mime, meta.caption ?? '', meta.excerpt ?? '', meta.context ?? '']
        .filter((part) => part !== '')
        .join(' ');
    return {
        root,
        async put(input) {
            if (input.bytes.byteLength === 0)
                throw new Error('empty-file');
            if (input.bytes.byteLength > maxBytes)
                throw new Error('file-too-large');
            const digest = createHash('sha256').update(input.bytes).digest('hex');
            const at = input.at ?? now();
            const { y, m, d, hms } = zoned(at);
            const name = safeName(input.name);
            const path = `${y}/${m}/${d}/${hms}-${digest.slice(0, 8)}-${name}`;
            const abs = join(root, path);
            mkdirSync(join(root, y, m, d), { recursive: true });
            const temp = `${abs}.part`;
            const fd = openSync(temp, 'w');
            try {
                writeSync(fd, input.bytes);
            }
            finally {
                closeSync(fd);
            }
            try {
                await rename(temp, abs);
            }
            catch (error) {
                try {
                    unlinkSync(temp);
                }
                catch {
                }
                throw error;
            }
            const meta = {
                id: digest,
                name,
                mime: input.mime === '' ? 'application/octet-stream' : input.mime,
                bytes: input.bytes.byteLength,
                path,
                at: at.toISOString(),
                ...(input.caption !== undefined && input.caption.trim() !== ''
                    ? { caption: input.caption.trim() }
                    : {}),
                ...(input.excerpt !== undefined && input.excerpt.trim() !== ''
                    ? { excerpt: input.excerpt.trim() }
                    : {}),
            };
            try {
                db?.put({
                    kind: KIND,
                    id: meta.id,
                    at: meta.at,
                    body: meta,
                    text: metaText(meta),
                });
            }
            catch {
            }
            return meta;
        },
        async read(id) {
            const meta = metaOf(id);
            if (meta === undefined)
                return undefined;
            try {
                const buffer = await readFile(join(root, meta.path));
                return new Uint8Array(buffer);
            }
            catch {
                return undefined;
            }
        },
        meta: metaOf,
        annotate(id, patch) {
            const meta = metaOf(id);
            if (meta === undefined)
                return undefined;
            const caption = patch.caption === undefined ? meta.caption : patch.caption.trim();
            const context = patch.context === undefined ? meta.context : patch.context.trim();
            const learned = patch.learned === undefined ? meta.learned : patch.learned;
            const next = {
                ...meta,
                ...(caption === undefined || caption === '' ? { caption: undefined } : { caption }),
                ...(context === undefined || context === '' ? { context: undefined } : { context }),
                ...(learned === undefined || learned.length === 0 ? { learned: undefined } : { learned }),
            };
            if (next.caption === undefined)
                delete next.caption;
            if (next.context === undefined)
                delete next.context;
            if (next.learned === undefined)
                delete next.learned;
            try {
                db?.put({ kind: KIND, id: meta.id, at: meta.at, body: next, text: metaText(next) });
            }
            catch {
            }
            return next;
        },
        list() {
            if (db === undefined)
                return [];
            return db.list(KIND, { all: true, oldest: true });
        },
        absPath(id) {
            const meta = metaOf(id);
            if (meta === undefined)
                return undefined;
            const abs = join(root, meta.path);
            return existsSync(abs) ? abs : undefined;
        },
    };
}
