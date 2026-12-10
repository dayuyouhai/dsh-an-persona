export function userSpokeAfter(db, kind, scope, at) {
    const rows = at === ''
        ? db.query(`SELECT 1 AS hit FROM records
         WHERE kind = ? AND scope = ? AND json_extract(body, '$.role') = 'user'
         LIMIT 1`, [kind, scope])
        : db.query(`SELECT 1 AS hit FROM records
         WHERE kind = ? AND scope = ? AND at > ?
           AND json_extract(body, '$.role') = 'user'
         LIMIT 1`, [kind, scope, at]);
    return rows.length > 0;
}
export function lastUserSpokeAt(db, kind, scope, before) {
    const cut = before === undefined || before === '' ? undefined : before;
    const rows = db.query(`SELECT at FROM records
     WHERE kind = ? AND scope = ? AND json_extract(body, '$.role') = 'user'
       ${cut === undefined ? '' : 'AND at < ?'}
     ORDER BY at DESC, rid DESC LIMIT 1`, cut === undefined ? [kind, scope] : [kind, scope, cut]);
    const at = rows[0]?.at;
    return typeof at === 'string' && at !== '' ? at : undefined;
}
