import { schemaVersionOf } from './schema_version.js';
import { CORE_DDL } from './schema/core.js';
import { LIFE_CASES_DDL, LIFE_STEPS_DDL } from './schema/life.js';
import { STATEMENTS_DDL } from './schema/statements.js';
export const SCHEMA_VERSION = 35;
const DDL = `${CORE_DDL}\n${STATEMENTS_DDL}\n${LIFE_STEPS_DDL}\n${LIFE_CASES_DDL}`;
const POST_MIGRATE_INDEXES = `
CREATE INDEX IF NOT EXISTS records_kind_scope_at ON records (kind, scope, at);
CREATE INDEX IF NOT EXISTS records_kind_person_at ON records (kind, person_id, at);
CREATE INDEX IF NOT EXISTS records_content_hash ON records (content_hash);
CREATE INDEX IF NOT EXISTS records_conversation_at ON records (kind, conversation_id, at);
CREATE INDEX IF NOT EXISTS records_canonical ON records (canonical_id);
CREATE INDEX IF NOT EXISTS memory_chunks_person_at ON memory_chunks (person_id, kind, at_start);
`;
export function migrate(db) {
    const current = schemaVersionOf(db);
    if (current !== 0 && current !== SCHEMA_VERSION) {
        throw new Error(`schema-migrate: database=${current}, plugin=${SCHEMA_VERSION}; 旧库只能走外部迁移`);
    }
    db.exec(DDL);
    db.exec(POST_MIGRATE_INDEXES);
    db.prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)').run('schema_version', String(SCHEMA_VERSION));
}
