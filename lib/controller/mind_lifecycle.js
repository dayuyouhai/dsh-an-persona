import { activeMind, briefMind, recentThought, } from '../memory/mind.js';
import { MIND_FLOOR, mindSalience } from '../memory/mind_salience.js';
import { clusterHeadOf, usedRecently } from '../memory/mind_stage.js';
export const DISTRACTION_RATE = 0.2;
function describe(entry, distraction, background) {
    return {
        id: entry.id,
        text: entry.text,
        why: entry.why,
        kind: entry.kind,
        weight: entry.weight,
        hits: entry.hits,
        basedOn: entry.basedOn,
        firstAt: entry.firstAt,
        lastAt: entry.lastAt,
        distraction,
        ...(background === undefined
            ? {}
            : {
                background: {
                    text: background.text,
                    why: background.why,
                    hits: background.hits,
                    firstAt: background.firstAt,
                },
            }),
    };
}
function candidatePool(entries, now) {
    const active = activeMind(entries, now).filter((entry) => entry.kind !== 'imagine' && mindSalience(entry, now) >= MIND_FLOOR);
    const cooledHeads = new Set(active.filter((entry) => usedRecently(entry, now)).map((entry) => clusterHeadOf(entry)));
    return active.filter((entry) => entry.derivedFrom === undefined &&
        !usedRecently(entry, now) &&
        !cooledHeads.has(clusterHeadOf(entry)));
}
export function selectThought(entries, now, opts) {
    const pool = candidatePool(entries, now);
    if (pool.length === 0)
        return undefined;
    const top = briefMind(pool, now);
    const residue = recentThought(pool, now);
    if (pool.length > 0 && opts.random() < DISTRACTION_RATE) {
        const others = pool.filter((entry) => entry.id !== top?.id && entry.id !== residue?.id && entry.id !== opts.lastDistractedId);
        if (others.length > 0) {
            const pick = others[Math.floor(opts.random() * others.length)] ?? others[0];
            if (pick !== undefined)
                return describe(pick, true);
        }
    }
    if (residue !== undefined) {
        return describe(residue, false, top !== undefined && top.id !== residue.id ? top : undefined);
    }
    if (top !== undefined)
        return describe(top, false);
    return undefined;
}
export function selectSeeds(entries, now, random, offset = 0) {
    const pool = candidatePool(entries, now);
    if (pool.length === 0)
        return undefined;
    const brief = briefMind(pool, now) ?? pool[0];
    if (brief === undefined)
        return undefined;
    const ordered = [brief, ...pool.filter((entry) => entry.id !== brief.id)];
    const a = ordered[((offset % ordered.length) + ordered.length) % ordered.length] ?? brief;
    const contenders = pool.filter((entry) => {
        if (entry.id === a.id || clusterHeadOf(entry) === clusterHeadOf(a))
            return false;
        const left = new Set(a.text);
        const right = new Set(entry.text);
        let common = 0;
        for (const char of left)
            if (right.has(char))
                common += 1;
        return common / Math.max(1, Math.min(left.size, right.size)) < 0.34;
    });
    const b = contenders.length === 0 ? undefined : contenders[Math.floor(random() * contenders.length)];
    return { a, ...(b === undefined ? {} : { b }) };
}
