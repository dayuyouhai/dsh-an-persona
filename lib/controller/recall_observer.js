import { buildRecallSample, createRecallSampleStore } from '../memory/recall_samples.js';
import { createDayCueAskStore } from '../memory/day_cue_store.js';
import { contentBigrams } from '../memory/expand.js';
export function createRecallObserver(deps) {
    if (deps.handle === undefined)
        return () => { };
    const handle = deps.handle;
    let sampleStore;
    let askStore;
    return (input) => {
        try {
            const query = input.query.trim();
            if (query === '')
                return;
            const at = input.at.trim() || new Date(deps.now?.() ?? Date.now()).toISOString();
            if (sampleStore === undefined)
                sampleStore = createRecallSampleStore(handle);
            const sample = buildRecallSample({
                query,
                at,
                evidence: input.evidence,
                ...(deps.chat.byId === undefined ? {} : { chatById: deps.chat.byId }),
            });
            if (sample !== undefined)
                sampleStore.add(sample);
            const nonAmbient = input.evidence.items.filter((item) => item.ambient !== true).length;
            if (contentBigrams(query).length > 0 && nonAmbient <= 2) {
                if (askStore === undefined)
                    askStore = createDayCueAskStore(handle);
                if (input.evidence.coverage.summary?.status === 'miss') {
                    askStore.add({ query, source: 'summary-miss', at });
                }
                const selfGap = input.evidence.gaps.some((gap) => gap.slot === 'self');
                const cardHit = input.evidence.coverage.self?.status === 'hit' || input.evidence.coverage.fact?.status === 'hit';
                if (selfGap && !cardHit)
                    askStore.add({ kind: 'fact', query, source: 'card-miss', at });
            }
        }
        catch {
        }
    };
}
