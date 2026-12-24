export function schemaVersionOf(db) {
    try {
        const row = db.prepare('SELECT value FROM meta WHERE key = ?').get('schema_version');
        const raw = row?.['value'];
        if (typeof raw !== 'string')
            return 0;
        const parsed = Number.parseInt(raw, 10);
        return Number.isFinite(parsed) ? parsed : 0;
    }
    catch {
        return 0;
    }
}
function tableExists(db, name) {
    return db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(name) !== undefined;
}
export function assertSchemaCurrent(db, path, targetVersion) {
    const fresh = !tableExists(db, 'meta') && !tableExists(db, 'records');
    if (fresh)
        return;
    const current = schemaVersionOf(db);
    if (current === targetVersion)
        return;
    if (current > targetVersion) {
        throw new Error(`schema-newer: database=${current}, plugin=${targetVersion}; 请升级插件，不要用旧版打开新库`);
    }
    throw new Error(`schema-outdated: database=${current}, plugin=${targetVersion}; run: node skills/dsh-persona-dev/scripts/migrate-legacy-db.mjs --db ${JSON.stringify(path)} --apply`);
}
export function isSchemaOutdated(error) {
    return error instanceof Error && error.message.startsWith('schema-outdated:');
}
