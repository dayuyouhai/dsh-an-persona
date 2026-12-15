import { compilePlan } from '../memory/evidence_pack.js';
import { DEFAULT_EVIDENCE_MAX, resolveLookupMax } from '../core/evidence_limits.js';
export function createLookupPackWiring(deps) {
    const lookupMax = () => resolveLookupMax(deps.evidenceMax?.() ?? DEFAULT_EVIDENCE_MAX);
    const rememberLookup = (pack) => {
        if (pack.items.length === 0)
            return;
        const fresh = pack.items.map((item) => ({
            handle: item.hit.handle ?? '',
            kind: item.hit.kind,
            id: item.hit.id,
            at: item.hit.at,
            text: item.full,
        }));
        const handles = new Set(fresh.map((row) => row.handle));
        const state = deps.recallStore.state();
        const kept = state.pointers.filter((row) => !handles.has(row.handle)).slice(0, 19);
        try {
            deps.recallStore.save({ pointers: [...fresh, ...kept].slice(0, 20), usage: state.usage });
        }
        catch {
        }
    };
    const lookupPack = async (plan) => {
        const embedder = deps.embedder();
        const slots = [];
        for (const slot of plan.slots) {
            const query = slot.retrievalQuery ?? slot.query;
            const vector = slot.vector ?? (embedder.status().state === 'ready' && query.length > 2
                ? await embedder.embed(query)
                : undefined);
            slots.push(vector === undefined ? slot : { ...slot, vector });
        }
        const pack = compilePlan({ ...plan, slots }, {
            lookup: deps.lookup,
            muted: new Set(),
            now: Date.now(),
            maxItems: lookupMax(),
            gate: 'wide',
            ...(deps.story === undefined ? {} : { story: deps.story }),
        });
        rememberLookup(pack);
        return pack;
    };
    const recallUsage = (surfaced, used) => {
        try {
            deps.recallStore.note(surfaced, used);
        }
        catch {
        }
    };
    return { lookupPack, lookupMax, recallUsage };
}
