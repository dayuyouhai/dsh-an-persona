export const LIVE_SESSION_KIND = 'live_session';
export const LIVE_SESSION_GAP_MS = 30 * 60_000;
function emptyStore() {
    return {
        get: () => undefined,
        touch: () => undefined,
        closeDue: () => 0,
        close: () => false,
    };
}
function idOf(sourceScope) {
    return `live:${sourceScope}`;
}
function parseAt(value) {
    return typeof value === 'string' && value !== '' ? Date.parse(value) : Number.NaN;
}
function iso(ms) {
    return new Date(ms).toISOString();
}
function normalize(raw) {
    if (typeof raw !== 'object' || raw === null)
        return undefined;
    const row = raw;
    if (typeof row.sourceScope !== 'string' || row.sourceScope === '')
        return undefined;
    if (row.state !== 'active' && row.state !== 'closed')
        return undefined;
    const opened = parseAt(row.openedAt);
    const active = parseAt(row.lastActiveAt);
    if (!Number.isFinite(opened) || !Number.isFinite(active))
        return undefined;
    return {
        id: typeof row.id === 'string' ? row.id : idOf(row.sourceScope),
        sourceScope: row.sourceScope,
        personId: typeof row.personId === 'string' ? row.personId : '',
        state: row.state,
        openedAt: iso(opened),
        lastActiveAt: iso(active),
        ...(typeof row.closedAt === 'string' && row.closedAt !== '' ? { closedAt: row.closedAt } : {}),
        ...(row.closeReason === 'idle' || row.closeReason === 'gap' || row.closeReason === 'manual' ? { closeReason: row.closeReason } : {}),
    };
}
export function createLiveSessionStore(db, gapMs = LIVE_SESSION_GAP_MS) {
    if (db === undefined)
        return emptyStore();
    const write = (session, at) => {
        db.put({ kind: LIVE_SESSION_KIND, id: session.id, at, body: session, text: '', scope: session.sourceScope });
    };
    const get = (sourceScope) => {
        if (sourceScope === '')
            return undefined;
        const raw = db.get(LIVE_SESSION_KIND, idOf(sourceScope));
        return normalize(raw);
    };
    const close = (sourceScope, reason = 'manual', at = new Date().toISOString()) => {
        const current = get(sourceScope);
        if (current === undefined || current.state !== 'active')
            return false;
        const closedAt = iso(Math.max(parseAt(current.lastActiveAt), parseAt(at) || Date.now()));
        write({ ...current, state: 'closed', closedAt, closeReason: reason }, closedAt);
        return true;
    };
    const touch = (input) => {
        const at = parseAt(input.at);
        if (!Number.isFinite(at) || input.sourceScope === '')
            return undefined;
        const stamp = iso(at);
        const current = get(input.sourceScope);
        if (current !== undefined && current.state === 'active') {
            const last = parseAt(current.lastActiveAt);
            if (at - last < gapMs) {
                if (at <= last)
                    return current;
                const next = { ...current, personId: input.personId, lastActiveAt: stamp };
                write(next, stamp);
                return next;
            }
            close(input.sourceScope, 'gap', iso(last + gapMs));
        }
        const session = {
            id: idOf(input.sourceScope),
            sourceScope: input.sourceScope,
            personId: input.personId,
            state: 'active',
            openedAt: stamp,
            lastActiveAt: stamp,
        };
        write(session, stamp);
        return session;
    };
    const closeDue = (now = Date.now()) => {
        let closed = 0;
        for (const raw of db.list(LIVE_SESSION_KIND, { all: true, oldest: true })) {
            const session = normalize(raw);
            if (session === undefined || session.state !== 'active')
                continue;
            const deadline = parseAt(session.lastActiveAt) + gapMs;
            if (deadline > now)
                continue;
            write({ ...session, state: 'closed', closedAt: iso(deadline), closeReason: 'idle' }, iso(deadline));
            closed += 1;
        }
        return closed;
    };
    return { get, touch, close, closeDue };
}
