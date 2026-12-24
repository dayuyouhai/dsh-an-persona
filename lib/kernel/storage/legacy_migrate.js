import { schemaVersionOf } from './schema_version.js';
export const MIN_AUTO_SOURCE_VERSION = 33;
export const PERSON_ADDED_COLUMNS = ['gender'];
export const MIND_ADDED_COLUMNS = [
    'cluster_id',
    'derived_from',
    'used_at',
    'hit_days',
    'evidence_key',
    'counter',
    'open_questions',
];
function tableExists(db, name) {
    return db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(name) !== undefined;
}
function columnsOf(db, table) {
    return db.prepare(`PRAGMA table_info(${table})`).all().map((row) => String(row['name']));
}
function countOf(db, sql) {
    return Number(db.prepare(sql).get()?.['c'] ?? 0);
}
function backupTo(db, path) {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backup = `${path}.bak-${stamp}`;
    db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    db.exec(`VACUUM INTO '${backup.replaceAll("'", "''")}'`);
    return backup;
}
function alignFtsRowid(db) {
    const hasMap = tableExists(db, 'records_fts_ids');
    const misaligned = countOf(db, 'SELECT count(*) AS c FROM records_fts WHERE rowid <> rid');
    if (!hasMap && misaligned === 0)
        return false;
    db.exec('BEGIN');
    try {
        db.exec('CREATE TABLE IF NOT EXISTS records_fts_rebuild (rid INTEGER PRIMARY KEY, bg TEXT, ug TEXT)');
        db.exec('DELETE FROM records_fts_rebuild');
        db.exec('INSERT INTO records_fts_rebuild (rid, bg, ug) SELECT rid, bg, ug FROM records_fts');
        db.exec('DELETE FROM records_fts');
        db.exec('INSERT INTO records_fts (rowid, rid, bg, ug) SELECT rid, rid, bg, ug FROM records_fts_rebuild');
        db.exec('DROP TABLE records_fts_rebuild');
        if (hasMap)
            db.exec('DROP TABLE records_fts_ids');
        db.exec('COMMIT');
    }
    catch (error) {
        try {
            db.exec('ROLLBACK');
        }
        catch {
        }
        throw error;
    }
    return true;
}
function addMissingColumns(db, table, wanted) {
    const present = columnsOf(db, table);
    const added = [];
    for (const name of wanted) {
        if (present.includes(name))
            continue;
        db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} TEXT`);
        added.push(`${table}.${name}`);
    }
    return added;
}
export function autoMigrateLegacy(db, path, target) {
    const from = schemaVersionOf(db);
    if (from === target) {
        throw new Error(`legacy-migrate: 库已是 ${target}，不该走到迁移`);
    }
    if (from > target) {
        throw new Error(`schema-newer: database=${from}, plugin=${target}; 请升级插件，不要用旧版打开新库`);
    }
    if (from < MIN_AUTO_SOURCE_VERSION) {
        throw new Error(`schema-outdated: database=${from}, plugin=${target}; 低于自动迁移下界 ${MIN_AUTO_SOURCE_VERSION}，` +
            `run: node skills/dsh-persona-dev/scripts/migrate-legacy-db.mjs --db ${JSON.stringify(path)} --apply`);
    }
    const backup = backupTo(db, path);
    const ftsRebuilt = alignFtsRowid(db);
    const columnsAdded = [
        ...addMissingColumns(db, 'persons', PERSON_ADDED_COLUMNS),
        ...addMissingColumns(db, 'mind', MIND_ADDED_COLUMNS),
    ];
    db.prepare("INSERT INTO meta (key, value) VALUES ('schema_version', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(String(target));
    const after = schemaVersionOf(db);
    if (after !== target) {
        throw new Error(`legacy-migrate: 写完版本号仍是 ${after}（目标 ${target}），备份在 ${backup}`);
    }
    return { from, to: target, backup, ftsRebuilt, columnsAdded };
}
