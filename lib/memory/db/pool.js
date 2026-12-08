function emptyPool() {
    return {
        all: () => [],
        get: () => undefined,
        put: () => { },
        remove: () => { },
        replace: () => { },
        count: () => 0,
    };
}
export function createRecordPool(db, options) {
    if (db === undefined)
        return emptyPool();
    const { kind, idOf, atOf } = options;
    return {
        all: () => db.list(kind, { all: true, oldest: true }),
        get: (id) => db.get(kind, id),
        put: (row) => db.put({ kind, id: idOf(row), at: atOf(row), body: row }),
        remove: (id) => db.remove(kind, id),
        replace(rows) {
            db.transact(() => {
                db.removeNotIn(kind, rows.map(idOf));
                db.putMany(rows.map((row) => ({ kind, id: idOf(row), at: atOf(row), body: row })));
            });
        },
        count: () => db.count(kind),
    };
}
