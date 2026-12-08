import { isDirectScope, normalizeScope, OWNER_SCOPE } from '../core/scope.js';
import { LEDGER_KEYS } from '../memory/db/ledger.js';
export function createLastChannel(ledger, now = () => new Date().toISOString()) {
    const read = () => {
        const value = ledger.read(LEDGER_KEYS.lastChannel);
        if (typeof value?.scope !== 'string')
            return undefined;
        const checked = normalizeScope(value.scope);
        if (!checked.ok)
            return undefined;
        return { scope: checked.scope, at: typeof value.at === 'string' ? value.at : '' };
    };
    return {
        mark(scope) {
            const checked = normalizeScope(scope);
            if (!checked.ok)
                return;
            if (read()?.scope === checked.scope)
                return;
            ledger.update(LEDGER_KEYS.lastChannel, () => ({ scope: checked.scope, at: now() }));
        },
        read,
        platformScope() {
            const current = read();
            if (current === undefined)
                return undefined;
            if (current.scope === OWNER_SCOPE || !isDirectScope(current.scope))
                return undefined;
            return current.scope;
        },
    };
}
