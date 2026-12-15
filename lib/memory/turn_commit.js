import { localTime } from '../core/time.js';
export const CARRIED_MAX_ITEMS = 24;
export const CARRIED_MAX_CHARS = 1200;
export const TURN_EVENT_SOURCE = 'turn';
function emptyStore() {
    return {
        commit: (input) => ({ id: '', scope: input.scope, at: input.at, empty: true }),
        recent: () => [],
        carried: () => [],
    };
}
function text(value, max) {
    if (typeof value !== 'string')
        return undefined;
    const trimmed = value.trim();
    if (trimmed === '')
        return undefined;
    return trimmed.length > max ? trimmed.slice(0, max) : trimmed;
}
function toCommit(event, scope, reply) {
    return {
        id: event.id,
        scope,
        at: event.at,
        title: event.title,
        ...(event.what === '' ? {} : { what: event.what }),
        ...(event.entities.length === 0 ? {} : { entities: event.entities }),
        ...(event.stance === '' ? {} : { stance: event.stance }),
        weight: event.weight,
        ...(reply === undefined || reply.length === 0 ? {} : { reply }),
    };
}
export function createTurnCommitStore(events) {
    if (events === undefined)
        return emptyStore();
    const commit = (input) => {
        const title = input.record === undefined ? undefined : text(input.record.title, 120);
        if (title === undefined)
            return { id: '', scope: input.scope, at: input.at, empty: true };
        const what = input.record?.what === undefined ? '' : (text(input.record.what, 240) ?? '');
        const entities = (input.record?.entities ?? [])
            .map((item) => text(item, 24))
            .filter((item) => item !== undefined)
            .slice(0, 8);
        const stance = input.record?.stance === undefined ? '' : (text(input.record.stance, 80) ?? '');
        const weight = input.record?.weight === undefined || !Number.isFinite(input.record.weight)
            ? 3
            : Math.max(1, Math.min(5, Math.round(input.record.weight)));
        const chatIds = (input.chatIds ?? []).map((id) => id.trim()).filter((id) => id !== '');
        const event = events.append({
            at: input.at,
            from: input.at,
            to: input.at,
            title,
            what,
            entities,
            stance,
            turns: 1,
            weight,
            source: TURN_EVENT_SOURCE,
            scope: input.scope,
            ...(chatIds.length === 0 ? {} : { chatIds: [...new Set(chatIds)] }),
        });
        return toCommit(event, input.scope, input.reply);
    };
    const recent = (scope, limit = CARRIED_MAX_ITEMS) => {
        const rows = events.readRecent(Math.max(50, limit * 3), scope)
            .filter((event) => event.source === TURN_EVENT_SOURCE)
            .slice(-Math.max(1, Math.min(200, Math.floor(limit))));
        return rows.map((event) => toCommit(event, scope));
    };
    const carried = (scope, options = {}) => {
        const now = options.now ?? Date.now();
        const cap = options.beforeAt === undefined ? undefined : Date.parse(options.beforeAt);
        const rows = recent(scope, 200)
            .filter((row) => row.title !== undefined)
            .filter((row) => cap === undefined || !Number.isFinite(cap) || Date.parse(row.at) < cap);
        const picked = [];
        let used = 0;
        for (let index = rows.length - 1; index >= 0; index -= 1) {
            const row = rows[index];
            if (row === undefined || row.title === undefined)
                continue;
            const stamp = localTime(row.at, now);
            const detail = row.what === undefined ? '' : `；${row.what}`;
            const line = `${stamp === '' ? '' : `${stamp} `}${row.title}${detail}`;
            if (picked.length >= CARRIED_MAX_ITEMS)
                break;
            if (used + line.length > CARRIED_MAX_CHARS && picked.length > 0)
                break;
            picked.push(line);
            used += line.length;
        }
        return picked.reverse();
    };
    return { commit, recent, carried };
}
