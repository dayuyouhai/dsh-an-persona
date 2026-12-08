import { OWNER_SCOPE } from '../core/scope.js';
import { OWNER_PERSON, normalizePersonId, personOfScope } from '../core/identity.js';
const MAX_LABEL = 64;
function cleanLabel(value) {
    return typeof value === 'string' ? value.trim().slice(0, MAX_LABEL) : '';
}
export function createPersonAccountStore(handle) {
    const db = () => handle?.db;
    const list = () => {
        const conn = db();
        if (conn === undefined)
            return [];
        const rows = conn.prepare('SELECT source_scope, person_id, label, first_seen, last_seen, linked_by FROM person_account').all();
        return rows.map((row) => ({
            sourceScope: String(row['source_scope'] ?? ''),
            personId: String(row['person_id'] ?? ''),
            label: String(row['label'] ?? ''),
            firstSeen: String(row['first_seen'] ?? ''),
            lastSeen: String(row['last_seen'] ?? ''),
            linkedBy: String(row['linked_by'] ?? ''),
        }));
    };
    const resolve = (sourceScope) => {
        const conn = db();
        if (conn === undefined || sourceScope === '')
            return personOfScope(sourceScope);
        const row = conn.prepare('SELECT person_id FROM person_account WHERE source_scope = ?').get(sourceScope);
        const personId = String(row?.['person_id'] ?? '');
        return personId === '' ? personOfScope(sourceScope) : personId;
    };
    const rewriteRecords = (sourceScope, personId) => {
        const conn = db();
        if (conn === undefined)
            return;
        conn.prepare('UPDATE records SET person_id = ? WHERE scope = ?').run(personId, sourceScope);
    };
    const canonicalPerson = (canonical) => {
        if (canonical === OWNER_SCOPE || canonical === OWNER_PERSON)
            return OWNER_PERSON;
        const checked = normalizePersonId(canonical);
        if (checked.ok)
            return checked.personId;
        return resolve(canonical);
    };
    return {
        resolve,
        personOf: resolve,
        labelOf(sourceScope) {
            const conn = db();
            if (conn === undefined)
                return undefined;
            const sql = sourceScope.startsWith('person:')
                ? "SELECT label FROM person_account WHERE person_id = ? AND label <> '' LIMIT 1"
                : 'SELECT label FROM person_account WHERE source_scope = ?';
            const row = conn.prepare(sql).get(sourceScope);
            const label = String(row?.['label'] ?? '');
            return label === '' ? undefined : label;
        },
        list,
        observe(input) {
            const conn = db();
            const scope = input.sourceScope;
            if (conn === undefined || scope === '')
                return;
            const now = new Date().toISOString();
            const label = cleanLabel(input.label);
            const personId = resolve(scope);
            conn.prepare(`INSERT INTO person_account (source_scope, person_id, label, first_seen, last_seen, linked_by)
         VALUES (?, ?, ?, ?, ?, '')
         ON CONFLICT(source_scope) DO UPDATE SET
           last_seen = excluded.last_seen,
           label = CASE WHEN excluded.label <> '' THEN excluded.label ELSE person_account.label END`).run(scope, personId, label, now, now);
        },
        link(input) {
            const conn = db();
            if (conn === undefined)
                return;
            const scope = input.sourceScope.trim();
            if (scope === '')
                return;
            const personId = canonicalPerson(input.canonical);
            const now = new Date().toISOString();
            handle?.transact(() => {
                conn.prepare(`INSERT INTO person_account (source_scope, person_id, label, first_seen, last_seen, linked_by)
           VALUES (?, ?, '', ?, ?, ?)
           ON CONFLICT(source_scope) DO UPDATE SET person_id = excluded.person_id, linked_by = excluded.linked_by`).run(scope, personId, now, now, input.linkedBy);
                rewriteRecords(scope, personId);
            });
        },
        unlink(sourceScope) {
            const conn = db();
            if (conn === undefined)
                return;
            const scope = sourceScope.trim();
            if (scope === '')
                return;
            handle?.transact(() => {
                conn.prepare('DELETE FROM person_account WHERE source_scope = ?').run(scope);
                rewriteRecords(scope, personOfScope(scope));
            });
        },
        unlinkPerson(personId) {
            const conn = db();
            const target = personId.trim();
            if (conn === undefined || target === '' || target === OWNER_PERSON)
                return;
            const rows = conn.prepare('SELECT source_scope FROM person_account WHERE person_id = ?').all(target);
            if (rows.length === 0)
                return;
            handle?.transact(() => {
                for (const row of rows) {
                    const scope = String(row['source_scope'] ?? '');
                    if (scope === '')
                        continue;
                    conn.prepare('DELETE FROM person_account WHERE source_scope = ?').run(scope);
                    rewriteRecords(scope, personOfScope(scope));
                }
            });
        },
    };
}
