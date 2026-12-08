import { createHash } from 'node:crypto';
const RECORD_WHERE = `
  kind in ('learn','diary','day','growth_snapshot')
  or body like '%名字定下%'
  or body like '%小名%'
  or body like '%忘掉可能不是故障%'
  or body like '%凌晨三点半的插件%'
`;
export function sourceFingerprint(db) {
    const hash = createHash('sha256');
    for (const row of db.prepare(`select id,kind,at,body from records where ${RECORD_WHERE} order by id`).all()) {
        add(hash, 'record', row.id, row.kind, row.at, row.body);
    }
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
