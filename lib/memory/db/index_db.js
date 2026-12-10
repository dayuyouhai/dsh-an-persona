import { existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { CHUNK_DDL } from '../../kernel/storage/schema/chunk.js';
import { VECTOR_DDL } from '../../kernel/storage/schema/vector.js';
import { handleOf, openHandle } from './connect.js';
import { ensureVectorOutbox } from './vector_outbox.js';
export const INDEX_SCHEMA_VERSION = 2;
const INDEX_META_DDL = `CREATE TABLE IF NOT EXISTS meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
)`;
export function indexDbPathOf(dataDir) {
    return join(dataDir, 'object_index.db');
}
function fileSize(path) {
    try {
        return existsSync(path) ? statSync(path).size : 0;
    }
    catch {
        return 0;
    }
}
function connectIndex(path) {
    const db = new DatabaseSync(path, { timeout: 3000 });
    db.exec('PRAGMA journal_mode = WAL');
    db.exec('PRAGMA busy_timeout = 3000');
    db.exec('PRAGMA synchronous = NORMAL');
    const version = Number(db.prepare('PRAGMA user_version').get()?.['user_version'] ?? 0);
    if (version > INDEX_SCHEMA_VERSION) {
        db.close();
        throw new Error(`index schema ${version} 高于本插件支持的 ${INDEX_SCHEMA_VERSION}，请升级插件或删除 ${path} 重建`);
    }
    db.exec(VECTOR_DDL);
    db.exec(CHUNK_DDL);
    db.exec(INDEX_META_DDL);
    ensureVectorOutbox(db);
    if (version < INDEX_SCHEMA_VERSION)
        db.exec(`PRAGMA user_version = ${INDEX_SCHEMA_VERSION}`);
    return db;
}
export function openIndexDb(dataDir, options = {}) {
    const path = resolve(options.file ?? indexDbPathOf(dataDir));
    const cached = handleOf(path);
    if (cached !== undefined)
        return { handle: cached };
    try {
        mkdirSync(dirname(path), { recursive: true });
        const handle = openHandle(path, () => connectIndex(path), () => ({
            records: 0,
            bytes: fileSize(path) + fileSize(`${path}-wal`) + fileSize(`${path}-shm`),
        }));
        return { handle };
    }
    catch (error) {
        return { error: error instanceof Error ? error.message : String(error) };
    }
}
