import { isDirectScope, normalizeScope, OWNER_PERSON } from './core/scope.js';
import { createRecordPool } from './memory/db/pool.js';
const KIND = 'subplugin_account';
const MAX_LABEL = 64;
function cleanLabel(value) {
    if (typeof value !== 'string')
        return undefined;
    const label = value.trim();
    return label === '' ? undefined : label.slice(0, MAX_LABEL);
}
export function createAccountRegistry(db, options = {}) {
    const now = options.now ?? (() => new Date());
    const identity = options.identity;
    const pool = createRecordPool(db, {
        kind: KIND,
        idOf: (row) => `${encodeURIComponent(row.pluginId)}|${row.who}`,
        atOf: (row) => row.lastSeenAt,
    });
    return {
        observe(input) {
            if (typeof input.pluginId !== 'string' || input.pluginId.trim() === '')
                return;
            const checked = normalizeScope(input.who);
            if (!checked.ok || !isDirectScope(checked.scope))
                return;
            const pluginId = input.pluginId.trim();
            const at = now().toISOString();
            const id = `${encodeURIComponent(pluginId)}|${checked.scope}`;
            const previous = pool.get(id);
            const label = cleanLabel(input.label) ?? previous?.label;
            identity?.observe({ sourceScope: checked.scope, ...(label === undefined ? {} : { label }) });
            pool.put({
                pluginId,
                who: checked.scope,
                ...(identity !== undefined || label === undefined ? {} : { label }),
                firstSeenAt: previous?.firstSeenAt ?? at,
                lastSeenAt: at,
            });
        },
        list() {
            const rows = pool.all().map((row) => {
                const label = identity?.labelOf(row.who) ?? row.label;
                return { ...row, ...(label === undefined || label === '' ? {} : { label }) };
            });
            return rows.sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt));
        },
        claimOwner(input) {
            if (identity === undefined)
                return false;
            const checked = normalizeScope(input.who);
            if (!checked.ok || !isDirectScope(checked.scope))
                return false;
            if (identity.resolve(checked.scope) === OWNER_PERSON)
                return false;
            identity.link({ sourceScope: checked.scope, canonical: OWNER_PERSON, linkedBy: input.why });
            return true;
        },
        isOwnerLinked(who) {
            if (identity === undefined)
                return false;
            const checked = normalizeScope(who);
            if (!checked.ok || !isDirectScope(checked.scope))
                return false;
            return identity.resolve(checked.scope) === OWNER_PERSON;
        },
    };
}
