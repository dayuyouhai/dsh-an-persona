import { V6_CATALOG } from '../../memory/persona_catalog_v6.js';
import { REPLY_DEFAULTS } from '../../config/reply.js';
import { TIC_DEFAULTS } from '../../core/tic.js';
import { WEATHER_DEFAULTS } from '../../config/weather.js';
import { LIFE_DEFAULTS } from '../../config/life.js';
import { SEARCH_ROUNDS_DEFAULTS } from './search_settings.js';
export function catalogMeta() {
    return {
        version: V6_CATALOG.version,
        noPresets: V6_CATALOG.composition.noPresets,
        blankAllowed: V6_CATALOG.composition.blankAllowed,
        agePolicy: V6_CATALOG.composition.agePolicy,
        slots: V6_CATALOG.composition.slots,
        counts: {
            identity: V6_CATALOG.identity.length,
            personality: V6_CATALOG.personality.length,
            traits: V6_CATALOG.traits.length,
            voice: V6_CATALOG.voice.length,
            accent: V6_CATALOG.accent.length,
            stance: V6_CATALOG.stance.length,
            quirks: V6_CATALOG.quirks.length,
            typing: V6_CATALOG.typing.length,
            quirkExamples: V6_CATALOG.quirks.reduce((sum, quirk) => sum + quirk.examples.length, 0),
            blind: V6_CATALOG.blind.length,
            relation: V6_CATALOG.relation.length,
            values: V6_CATALOG.values.length,
        },
    };
}
export function catalogSnapshot() {
    return { catalog: V6_CATALOG };
}
export function personaSettingsSnapshot(deps) {
    return {
        persona: {
            ...deps.persona.view(),
            profile: deps.persona.profile(),
            catalog: catalogMeta(),
        },
        wake: deps.wakeSettings.current(),
        search: searchView(deps),
        backup: deps.backup.view(),
        drift: deps.driftSettings.current(),
        tic: deps.ticSettings?.current() ?? { ...TIC_DEFAULTS },
        tics: deps.tic?.read() ?? [],
        ticSnapshots: deps.tic?.snapshots() ?? [],
        diary: deps.diarySettings?.current() ?? { enabled: false },
        weather: deps.weatherSettings?.current() ?? WEATHER_DEFAULTS,
        weatherStatus: deps.weather?.status(),
        life: deps.lifeSettings?.current() ?? { ...LIFE_DEFAULTS },
        lifeStats: deps.life?.stats(),
        ...(deps.mindStatus === undefined ? {} : { mindStatus: deps.mindStatus() }),
        reject: deps.rejectSettings ? deps.rejectSettings.current() : { enabled: true, retries: 1 },
        rejectStats: deps.rejectStats ? deps.rejectStats.snapshot() : { total: 0, today: 0, sources: [], purposes: [] },
        reply: deps.replySettings ? deps.replySettings.current() : REPLY_DEFAULTS,
    };
}
export function wakeSettingsSnapshot(deps) {
    return {
        wake: deps.wakeSettings.current(),
        stats: deps.wake(),
    };
}
export function searchView(deps) {
    const rounds = deps.searchRounds?.current() ?? SEARCH_ROUNDS_DEFAULTS;
    return {
        ...deps.search.status(),
        maxRounds: rounds.maxRounds,
        evidenceMin: rounds.evidenceMin,
        evidenceMax: rounds.evidenceMax,
        objectRouter: rounds.objectRouter,
        ...(deps.dayCues === undefined ? {} : { dayCues: deps.dayCues.status() }),
    };
}
export function searchSnapshot(deps) {
    return { search: searchView(deps) };
}
