import { applyLifePatch, compactLifeText, emptyLifeFrame, renderLifeState, textFromQuote, viewLifeState, } from '../core/life_state.js';
import { createLifeStateStore } from '../memory/life_state_store.js';
function quoteOf(text) {
    return compactLifeText(text ?? '') !== '';
}
export function createLifeStateRuntime(deps) {
    const now = deps.now ?? (() => Date.now());
    const store = deps.store ?? createLifeStateStore(deps.ledger);
    const view = (nowMs = now()) => viewLifeState(store.read() ?? emptyLifeFrame(), nowMs);
    return {
        read: () => store.read(),
        view,
        promptLines: (nowMs = now()) => renderLifeState(store.read() ?? emptyLifeFrame(), nowMs),
        apply(patches, context) {
            const at = context.at ?? now();
            const finalText = compactLifeText(context.finalSegments.join('\n'));
            const userText = compactLifeText(context.userText);
            const accepted = [];
            const dropped = [];
            for (const patch of patches.slice(0, 4)) {
                if (!quoteOf(patch.quote)) {
                    dropped.push({ patch, reason: 'quote-empty' });
                    continue;
                }
                if (patch.source === 'world') {
                    if (context.worldRecord === undefined || compactLifeText(patch.quote) !== compactLifeText(context.worldRecord)) {
                        dropped.push({ patch, reason: 'not-world-record' });
                        continue;
                    }
                }
                else if (patch.source === 'user') {
                    if (userText === '' || !userText.includes(compactLifeText(patch.quote))) {
                        dropped.push({ patch, reason: 'quote-not-from-user' });
                        continue;
                    }
                }
                else {
                    if (context.planKind !== 'speak') {
                        dropped.push({ patch, reason: 'self-not-spoken' });
                        continue;
                    }
                    if (finalText === '' || !finalText.includes(compactLifeText(patch.quote))) {
                        dropped.push({ patch, reason: 'quote-not-from-final-segments' });
                        continue;
                    }
                }
                if (patch.text !== undefined && patch.text.trim() !== '' && !textFromQuote(patch.text, patch.quote)) {
                    dropped.push({ patch, reason: 'text-not-from-quote' });
                    continue;
                }
                accepted.push(patch);
            }
            if (accepted.length === 0)
                return { applied: [], dropped, problems: [] };
            const applied = [];
            const coreDropped = [];
            const written = store.update((current) => {
                let frame = current;
                for (const patch of accepted) {
                    const result = applyLifePatch(frame, patch, at);
                    if (result.reason !== undefined) {
                        coreDropped.push({ patch, reason: result.reason });
                        continue;
                    }
                    frame = result.frame;
                    applied.push(patch);
                }
                return frame;
            });
            if (written === undefined) {
                return {
                    applied: [],
                    dropped: [...dropped, ...accepted.map((patch) => ({ patch, reason: 'store-write-failed' }))],
                    problems: store.problems(),
                };
            }
            return {
                applied,
                dropped: [...dropped, ...coreDropped],
                problems: store.problems(),
            };
        },
        problems: () => store.problems(),
    };
}
