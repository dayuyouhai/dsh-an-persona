import { createLifeCaseStore } from '../memory/life_case_store.js';
import { selectLifeCaseCandidates } from './life_case_seeds.js';
import { createLifeSearch } from './life_search.js';
import { createLifeRuntime } from './life_triage_runtime.js';
import { createLifeStateRuntime } from './life_state_runtime.js';
export function setupLife(deps) {
    const store = createLifeCaseStore(deps.handle, deps.ledger);
    const search = createLifeSearch({
        store,
        ...(deps.learn === undefined ? {} : { learn: deps.learn }),
        forbidden: () => [
            deps.people.ownerCard().who,
            ...deps.people.cards().map((card) => card.who),
            ...deps.people.calls(),
            deps.weather.current().city,
            deps.weather.current().district,
        ],
        recentUserTexts: () => deps.chat.recent(20).filter((entry) => entry.role === 'user').map((entry) => entry.text),
    });
    const candidates = (state) => selectLifeCaseCandidates(state, {
        queue: (current) => current?.queue ?? store.read()?.queue ?? [],
    });
    const lifeState = deps.lifeState ?? createLifeStateRuntime({
        ledger: deps.ledger,
        ...(deps.now === undefined ? {} : { now: deps.now }),
    });
    return {
        store,
        runtime: createLifeRuntime({
            store,
            search,
            settings: () => deps.lifeSettings.current(),
            feed: (input) => deps.pipeline.feed(input),
            candidates,
            lastTalkAt: () => deps.chat.recent(1)[0]?.at,
            lifeState,
            ...(deps.now === undefined ? {} : { now: deps.now }),
            ...(deps.onTrace === undefined ? {} : { onTrace: deps.onTrace }),
        }),
    };
}
