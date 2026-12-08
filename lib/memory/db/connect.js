import { existsSync, mkdirSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { SCHEMA_VERSION, migrate } from '../../kernel/storage/schema.js';
import { assertSchemaCurrent } from '../../kernel/storage/schema_version.js';
import { ensureMemoryLayers } from './memory_layers.js';
import { ensureChunkTable } from './chunk_store.js';
import { ensureIndexOutbox } from './index_outbox.js';
import { ensureVectorOutbox } from './vector_outbox.js';
import { ensureFactClaimTables } from './fact_claim_ddl.js';
import { ensureRecallLabelTable } from './recall_label_ddl.js';
const HANDLES = new Map();
export function dbPathOf(dataDir) {
    return join(dataDir, 'persona.db');
}
function fileSize(path) {
    try {
        return existsSync(path) ? statSync(path).size : 0;
    }
    catch {
        return 0;
    }
}
function countOf(db, sql) {
    try {
        const row = db.prepare(sql).get();
        const raw = row?.['c'];
        if (typeof raw === 'number')
            return raw;
        if (typeof raw === 'bigint')
            return Number(raw);
        return 0;
    }
    catch {
        return 0;
    }
}
function connect(path) {
    const db = new DatabaseSync(path, { timeout: 3000 });
    db.exec('PRAGMA journal_mode = WAL');
    db.exec('PRAGMA busy_timeout = 3000');
    db.exec('PRAGMA synchronous = NORMAL');
    db.exec('PRAGMA foreign_keys = ON');
    try {
        assertSchemaCurrent(db, path, SCHEMA_VERSION);
        migrate(db);
    }
    catch (error) {
        try {
            db.close();
        }
        catch {
        }
        throw error;
    }
    try {
        ensureRecallLabelTable(db);
    }
    catch (error) {
        console.warn('[persona] recall_labels 建表失败，校准卡降级：', error);
    }
    try {
        const backupPath = path === ':memory:'
            ? undefined
            : join(dirname(path), `${basename(path)}.pre-fact-claims.bak`);
        ensureFactClaimTables(db, { backupPath });
    }
    catch (error) {
        console.warn('[persona] fact_claims 迁移失败，旧表保留：', error);
    }
    try {
        ensureMemoryLayers(db);
    }
    catch {
    }
    try {
        ensureChunkTable(db);
    }
    catch {
    }
    try {
        ensureIndexOutbox(db);
    }
    catch {
    }
    try {
        ensureVectorOutbox(db);
    }
    catch {
    }
    return db;
}
export function closeDb(dataDir, options = {}) {
    const path = resolve(options.file ?? dbPathOf(dataDir));
    HANDLES.get(path)?.close();
}
export function openDb(dataDir, options = {}) {
    const path = resolve(options.file ?? dbPathOf(dataDir));
    const cached = HANDLES.get(path);
    if (cached !== undefined)
        return { handle: cached };
    let db;
    try {
        mkdirSync(dirname(path), { recursive: true });
        db = connect(path);
        let current = db;
        let savepoint = 0;
        const handle = {
            get db() {
                return current;
            },
            path,
            stats() {
                return {
                    records: countOf(current, 'SELECT count(*) AS c FROM records'),
                    bytes: fileSize(path) + fileSize(`${path}-wal`) + fileSize(`${path}-shm`),
                };
            },
            transact(work) {
                savepoint += 1;
                const name = `sp_${savepoint}`;
                current.exec(`SAVEPOINT ${name}`);
                try {
                    work();
                    current.exec(`RELEASE ${name}`);
                }
                catch (error) {
                    try {
                        current.exec(`ROLLBACK TO ${name}`);
                        current.exec(`RELEASE ${name}`);
                    }
                    catch {
                    }
                    throw error;
                }
                finally {
                    savepoint -= 1;
                }
            },
            reopen() {
                try {
                    current.exec('PRAGMA wal_checkpoint(TRUNCATE)');
                }
                catch {
                }
                try {
                    current.close();
                }
                catch {
                }
                try {
                    current = connect(path);
                    return true;
                }
                catch {
                    return false;
                }
            },
            close() {
                HANDLES.delete(path);
                try {
                    current.exec('PRAGMA wal_checkpoint(TRUNCATE)');
                }
                catch {
                }
                try {
                    current.close();
                }
                catch {
                }
            },
        };
        HANDLES.set(path, handle);
        return { handle };
    }
    catch (error) {
        try {
            db?.close();
        }
        catch {
        }
        return { error: error instanceof Error ? error.message : String(error) };
    }
}
