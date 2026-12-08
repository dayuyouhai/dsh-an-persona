function text(value) {
    return typeof value === 'string' ? value : '';
}
export function auditViewsOf(conn, who) {
    const auditById = new Map();
    const rows = conn
        .prepare(`SELECT impression_id, status, claim, evidence, verifier, verified_at
       FROM fact_claims WHERE person_id = ? AND impression_id IS NOT NULL`)
        .all(who);
    for (const row of rows) {
        const id = text(row['impression_id']);
        const status = text(row['status']);
        if (id === '')
            continue;
        if (status !== 'pending' && status !== 'active' && status !== 'rejected' && status !== 'disputed' && status !== 'superseded')
            continue;
        auditById.set(id, {
            status,
            claim: text(row['claim']),
            evidence: text(row['evidence']),
            verifier: text(row['verifier']),
            verifiedAt: text(row['verified_at']),
        });
    }
    return auditById;
}
