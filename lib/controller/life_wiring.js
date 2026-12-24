import { createLifeCaseStore } from '../memory/life_case_store.js';
import { selectLifeCaseCandidates } from './life_case_seeds.js';
import { createLifeSearch } from './life_search.js';
import { createLifeRuntime } from './life_triage_runtime.js';
import { createLifeStateRuntime } from './life_state_runtime.js';
import { createLifeWorldRuntime } from './life_world_runtime.js';
import { islandLines } from './wake_scene.js';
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
    const learn = deps.learn;
    const news = learn === undefined
        ? undefined
        : async (query) => {
            if (search.leakOf(query) !== undefined)
                return [];
            try {
                const out = await learn.search(query);
                return out.ok ? out.hits : [];
            }
            catch {
                return [];
            }
        };
    const worldRuntime = createLifeWorldRuntime({
        store,
        settings: () => deps.lifeSettings.current(),
        lifeState,
        ...(deps.weather.status === undefined ? {} : { weatherStatus: deps.weather.status }),
        ...(news === undefined ? {} : { news }),
        topics: () => deps.learn?.topics?.() ?? [],
        ...(deps.persona.disposition === undefined ? {} : { disposition: deps.persona.disposition }),
        ...(deps.now === undefined ? {} : { now: deps.now }),
        ...(deps.onTrace === undefined ? {} : { onTrace: deps.onTrace }),
    });
    const runtime = createLifeRuntime({
        store,
        search,
        settings: () => deps.lifeSettings.current(),
        feed: (input) => deps.pipeline.feed(input),
        candidates,
        lastTalkAt: () => deps.chat.recent(1)[0]?.at,
        lifeState,
        ...(deps.now === undefined ? {} : { now: deps.now }),
        ...(deps.onTrace === undefined ? {} : { onTrace: deps.onTrace }),
    });
    const combined = {
        ...runtime,
        statePrompt: (at) => {
            const when = at ?? deps.now?.() ?? Date.now();
            const state = runtime.statePrompt(when);
            const board = worldRuntime.islandBoard(when);
            const stale = state.length === 0 || state.some((line) => line.startsWith('刚才') || line.startsWith('上次知道'));
            return islandLines(board, { hereLines: state, mode: 'chat', staleHint: stale });
        },
        worldBeat: (beat, at) => worldRuntime.worldBeat(beat, at),
        prepareIsland: () => worldRuntime.prepareIsland(),
        islandBoard: (at) => worldRuntime.islandBoard(at),
        worldView: () => worldRuntime.worldView(),
        tasteNow: () => worldRuntime.tasteNow(),
        stats: () => {
            const base = runtime.stats();
            const world = worldRuntime.worldView();
            return { ...base, ...(world === undefined ? {} : { world }) };
        },
    };
    const searchPort = deps.learn === undefined
        ? undefined
        : { searchOnce: (query) => search.runOnce({ query }, deps.lifeSettings.current().maxSearchesPerDay) };
    return { store, runtime: combined, ...(searchPort === undefined ? {} : { search: searchPort }) };
}
