import { localDateKey } from './time.js';
import { ZONES, ZONE_META, climateOf, condOf, emptyWorldState, hmHours, routineFor, seasonOf, tempOf, weatherKindOf, zoneOfState, } from './world.js';
export function worldEnvOf(status, now) {
    const season = seasonOf(now);
    const active = status !== undefined && status.enabled && status.city !== '';
    const climate = active ? climateOf(status.latitude) : 'subtropical';
    const cond = active ? condOf(status.text) : '';
    const kind = active && cond !== '' ? weatherKindOf(cond) : null;
    const weather = active && kind !== null
        ? { kind, cond, temp: tempOf(status.text) }
        : null;
    let ephem = null;
    const src = active ? status.ephem : undefined;
    if (src !== undefined) {
        const sunrise = hmHours(src.sunrise);
        const sunset = hmHours(src.sunset);
        if (sunrise !== undefined && sunset !== undefined) {
            ephem = {
                sunrise,
                sunset,
                moonrise: hmHours(src.moonrise) ?? null,
                moonset: hmHours(src.moonset) ?? null,
                moonPhase: typeof src.moonPhase === 'number' && Number.isFinite(src.moonPhase) ? src.moonPhase : 0.5,
                moonIllum: typeof src.moonIllum === 'number' && Number.isFinite(src.moonIllum) ? src.moonIllum : 0.5,
            };
        }
    }
    return { season, climate, weather, ephem };
}
export function islandWalkOf(steps) {
    return steps
        .filter((step) => step.kind === 'world')
        .map((step) => {
        const at = Date.parse(step.at);
        const clock = Number.isFinite(at) ? new Date(at).toTimeString().slice(0, 5) : '';
        const place = (step.place ?? '').trim();
        const doing = (step.text ?? '').trim();
        return `${clock} ${place}${doing === '' ? '' : ` · ${doing}`}`.trim();
    })
        .filter((line) => line !== '');
}
export function islandBoardOf(input) {
    const state = input.world ?? emptyWorldState();
    const today = localDateKey(input.now);
    const model = state.day === today && state.clues.length === ZONES.length;
    const here = [];
    const scene = input.stateView?.scene;
    const activity = input.stateView?.activity;
    if (scene?.status === 'active' && scene.text.trim() !== '')
        here.push(scene.text.trim());
    if (activity?.status === 'active' && activity.text.trim() !== '')
        here.push(activity.text.trim());
    const clues = model
        ? state.clues.map((clue) => ({
            id: clue.id,
            zone: clue.zone,
            zoneName: ZONE_META[clue.zone].name,
            icon: clue.icon,
            label: clue.label,
            title: clue.title,
            text: clue.text,
            ...(clue.exploredAt === undefined ? {} : { exploredAt: clue.exploredAt }),
            ...(clue.news === undefined ? {} : { news: clue.news }),
        }))
        : ZONES.map((id) => {
            const item = routineFor(id, input.now, input.env.weather?.kind ?? null, input.taste);
            return {
                id: `fallback-${id}`,
                zone: id,
                zoneName: ZONE_META[id].name,
                icon: item.icon,
                label: item.label,
                title: item.title,
                text: item.text,
            };
        });
    const news = model && state.newsDay === today ? state.news : [];
    return {
        due: input.due,
        source: model ? 'model' : 'missing',
        here,
        walked: input.walked.slice(-3),
        taste: input.taste,
        clues,
        news,
        prev: state.prev,
        env: input.env,
        ...(state.lastError === undefined || state.lastError === '' ? {} : { lastError: state.lastError }),
        attempts: state.attempts,
    };
}
export function worldViewOf(world, stateView, now, env, taste, walked) {
    const today = localDateKey(now);
    const state = world ?? emptyWorldState();
    const zone = zoneOfState(stateView);
    const model = state.day === today && state.clues.length === ZONES.length;
    const clues = model
        ? state.clues.map((clue) => ({
            id: clue.id,
            zone: clue.zone,
            kind: 'model',
            icon: clue.icon,
            label: clue.label,
            title: clue.title,
            text: clue.text,
            ...(clue.news === undefined ? {} : { news: clue.news }),
            explored: clue.exploredAt !== undefined || clue.zone === zone,
        }))
        : ZONES.map((id) => {
            const item = routineFor(id, now, env.weather?.kind ?? null, taste);
            return {
                id: `fallback-${id}`,
                zone: id,
                kind: 'fallback',
                icon: item.icon,
                label: item.label,
                title: item.title,
                text: item.text,
                explored: id === zone,
            };
        });
    const news = model && state.newsDay === today ? state.news : [];
    return {
        day: today,
        source: model ? 'model' : 'missing',
        ...(model && state.generatedAt !== undefined ? { generatedAt: state.generatedAt } : {}),
        ...(state.lastError === undefined || state.lastError === '' ? {} : { lastError: state.lastError }),
        ...(state.attempts > 0 ? { attempts: state.attempts } : {}),
        ...(zone === undefined ? {} : { zone }),
        nowMs: now,
        clues,
        news,
        walked,
        taste,
        env,
    };
}
