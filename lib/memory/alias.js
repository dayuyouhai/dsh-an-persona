import { createRecordPool } from './db/pool.js';
const MAX_WHY = 120;
export function createAliasStore(db, identity) {
    const pool = createRecordPool(db, {
        kind: 'alias',
        idOf: (row) => row.who,
        atOf: (row) => row.at,
    });
    return {
        all: () => pool.all(),
        resolve(who) {
            let current = who;
            const seen = new Set();
            for (;;) {
                if (seen.has(current))
                    return who;
                seen.add(current);
                const hit = pool.get(current);
                if (hit === undefined)
                    return current;
                current = hit.canonical;
            }
        },
        aliasesOf: (canonical) => pool.all().filter((item) => item.canonical === canonical),
        link(input) {
            const who = input.who.trim();
            const canonical = input.canonical.trim();
            if (who === '' || canonical === '' || who === canonical)
                return pool.all();
            const now = new Date().toISOString();
            pool.put({ who, canonical, at: now, why: input.why.slice(0, MAX_WHY) });
            identity?.link({ sourceScope: who, canonical, linkedBy: 'alias' });
            return pool.all();
        },
        unlink(who) {
            const target = who.trim();
            if (target === '')
                return pool.all();
            pool.remove(target);
            identity?.unlink(target);
            return pool.all();
        },
        claim(input, minConfidence, canonical) {
            const who = input.claim.trim();
            if (who === '' || input.evidence.trim() === '')
                return undefined;
            if (!Number.isFinite(input.confidence) || input.confidence < minConfidence)
                return undefined;
            if (who === canonical)
                return undefined;
            this.link({ who, canonical, why: input.evidence });
            return pool.get(who);
        },
    };
}
