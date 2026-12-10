import { createHash } from 'node:crypto';
import { OBJECT_KEYWORD_REV, OBJECT_KINDS } from './db/object_rev.js';
const REV_KINDS = [...OBJECT_KINDS, OBJECT_KEYWORD_REV];
export function sourceFingerprint(db) {
    const hash = createHash('sha256');
    const marks = REV_KINDS.map(() => '?').join(',');
    let revs = [];
    try {
        revs = db.prepare(`select kind,rev from records_rev where kind in (${marks}) order by kind`).all(...REV_KINDS);
    }
    catch {
        revs = [];
    }
    for (const row of revs)
        add(hash, 'rev', row.kind, row.rev);
    for (const row of db.prepare('select artifact_id,type,first_at,text from artifacts order by artifact_id').all()) {
        add(hash, 'artifact', row.artifact_id, row.type, row.first_at, row.text);
    }
    for (const row of db.prepare('select name,role from persons order by name').all()) {
        add(hash, 'person', row.name, row.role);
    }
    for (const row of db.prepare('select text,superseded_by from terms order by text').all()) {
        add(hash, 'term', row.text, row.superseded_by);
    }
    return hash.digest('hex');
}
function add(hash, ...parts) {
    for (const part of parts) {
        hash.update(String(part ?? ''));
        hash.update('\u0001');
    }
    hash.update('\u0002');
}
