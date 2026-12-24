import { EMPTY_TASTE, NEWS_QUERIES, ZONES, ZONE_META, emptyWorldState, islandBoardOf, islandDue, islandSlotOf, normalizeIslandOutput, resolveWorldGo, routineFor, tasteOf, worldEnvOf, worldNewsFromHits, worldViewOf, } from '../core/world.js';
import { localClock, localDateKey } from '../core/time.js';
function traceText(error) {
    return error instanceof Error ? error.message : String(error);
}
export function createLifeWorldRuntime(deps) {
    const now = deps.now ?? (() => Date.now());
    const worldOf = () => {
        try {
            return deps.store.read()?.world ?? emptyWorldState();
        }
        catch {
            return emptyWorldState();
        }
    };
    const envAt = (at) => {
        try {
            return worldEnvOf(deps.weatherStatus?.(), at);
        }
        catch {
            return worldEnvOf(undefined, at);
        }
    };
    const walkedAt = (at) => {
        try {
            const steps = deps.store.stepsOn(localDateKey(at), 400).filter((step) => step.kind === 'world');
            return steps
                .slice()
                .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
                .slice(-4)
                .map((step) => {
                const clock = Number.isFinite(Date.parse(step.at)) ? localClock(step.at) : '';
                const place = step.place ?? '';
                const doing = step.text.trim();
                return `${clock} ${place}${doing === '' ? '' : ` · ${doing}`}`.trim();
            })
                .filter((line) => line !== '');
        }
        catch {
            return [];
        }
    };
    const tasteNow = () => {
        try {
            let steps = [];
            try {
                steps = deps.store.worldSteps(120);
            }
            catch {
                steps = [];
            }
            let topics = [];
            try {
                topics = deps.topics?.() ?? [];
            }
            catch {
                topics = [];
            }
            let disposition;
            try {
                disposition = deps.disposition?.();
            }
            catch {
                disposition = undefined;
            }
            return tasteOf({ steps, topics, ...(disposition === undefined ? {} : { disposition }), now: now() });
        }
        catch {
            return EMPTY_TASTE;
        }
    };
    const worldGo = (move, at = now()) => {
        try {
            const world = worldOf();
            const resolved = resolveWorldGo(move, world, at);
            if (resolved === undefined) {
                const target = typeof move === 'object' && move !== null && typeof move['go'] === 'string'
                    ? move['go'].trim().slice(0, 20)
                    : '';
                deps.onTrace?.(`world go ignored: unknown target ${target === '' ? '(empty)' : JSON.stringify(target)}`);
                return false;
            }
            const last = deps.store.lastWorldStep();
            let sameRecent = false;
            if (last !== undefined) {
                const lastAt = Date.parse(last.at);
                sameRecent = last.place === resolved.zoneName
                    && (last.activity ?? '') === (resolved.doing ?? '')
                    && Number.isFinite(lastAt) && at >= lastAt && at - lastAt < 30 * 60_000;
            }
            const record = `在${resolved.zoneName}${resolved.doing === undefined ? '' : `，${resolved.doing}`}`;
            const patches = [
                { op: 'set', slot: 'scene', source: 'world', quote: record, text: `在${resolved.zoneName}` },
                resolved.doing === undefined
                    ? { op: 'close', slot: 'activity', source: 'world', quote: record }
                    : { op: 'open', slot: 'activity', source: 'world', quote: record, text: resolved.doing, duration: 'scene' },
            ];
            const context = {
                userText: '',
                finalSegments: [],
                planKind: 'silent',
                worldRecord: record,
                at,
            };
            const report = deps.lifeState.apply(patches, context);
            const applied = report?.applied ?? [];
            const dropped = report?.dropped ?? [];
            const problems = report?.problems ?? [];
            if (applied.length === 0 && (dropped.length > 0 || problems.length > 0)) {
                const reasons = [...dropped.map((item) => item.reason), ...problems].join(', ');
                deps.onTrace?.(`world go failed: life-state rejected (${reasons})`);
                return false;
            }
            if (dropped.length > 0 || problems.length > 0) {
                const reasons = [...dropped.map((item) => item.reason), ...problems].join(', ');
                deps.onTrace?.(`world go state warning: ${reasons}`);
            }
            if (!sameRecent) {
                deps.store.worldMove({
                    at,
                    zone: resolved.zone,
                    zoneName: resolved.zoneName,
                    ...(resolved.clueId === undefined ? {} : { clueId: resolved.clueId }),
                    ...(resolved.doing === undefined ? {} : { doing: resolved.doing }),
                });
            }
            deps.onTrace?.(`world go: ${record}${sameRecent ? ' (refresh)' : ''}`);
            return true;
        }
        catch (error) {
            deps.onTrace?.(`world go failed: ${traceText(error)}`);
            return false;
        }
    };
    const worldBeat = (beat, at = now()) => {
        try {
            const settings = deps.settings();
            if (beat.island !== undefined || islandDue(settings, worldOf(), at)) {
                const world = worldOf();
                if (islandDue(settings, world, at)) {
                    const today = localDateKey(at);
                    const news = world.newsDay === today ? world.news : [];
                    if (beat.island === undefined) {
                        deps.store.noteIslandAttempt('no-island', at);
                    }
                    else {
                        const out = normalizeIslandOutput(beat.island, news, world.newsDay, today);
                        if (out.clues !== undefined) {
                            deps.store.setIsland({ day: today, clues: out.clues, news }, at);
                            deps.onTrace?.(`island written (${out.clues.length})${out.missingAsk === true ? ' · no ask clue' : ''}`);
                        }
                        else {
                            deps.store.noteIslandAttempt(out.error ?? 'invalid', at);
                            deps.onTrace?.(`island attempt: ${out.error ?? 'invalid'}`);
                        }
                    }
                }
            }
            if (beat.world !== undefined)
                worldGo(beat.world, at);
        }
        catch (error) {
            deps.onTrace?.(`worldBeat threw: ${traceText(error)}`);
        }
    };
    const prepareIsland = async () => {
        try {
            const at = now();
            const settings = deps.settings();
            const world = worldOf();
            if (deps.news === undefined)
                return;
            if (!islandDue(settings, world, at))
                return;
            const today = localDateKey(at);
            if (world.newsDay === today)
                return;
            const tried = world.newsDay === today ? world.newsTried : 0;
            if (tried >= 2)
                return;
            const query = NEWS_QUERIES[Math.min(tried, NEWS_QUERIES.length - 1)] ?? NEWS_QUERIES[0] ?? '';
            if (query === '')
                return;
            let hits = [];
            try {
                hits = await deps.news(query);
            }
            catch (error) {
                deps.onTrace?.(`island news failed: ${traceText(error)}`);
            }
            const list = worldNewsFromHits(hits);
            deps.store.setNews(today, list, tried + 1, at);
            deps.onTrace?.(`island news: ${list.length} 条`);
        }
        catch (error) {
            deps.onTrace?.(`prepareIsland threw: ${traceText(error)}`);
        }
    };
    const islandBoard = (at = now()) => {
        try {
            const world = worldOf();
            const env = envAt(at);
            const taste = tasteNow();
            return islandBoardOf({
                world,
                stateView: deps.lifeState.view(at),
                now: at,
                env,
                taste,
                due: islandDue(deps.settings(), world, at),
                walked: walkedAt(at),
            });
        }
        catch (error) {
            deps.onTrace?.(`islandBoard failed: ${traceText(error)}`);
            return islandBoardOf({ world: undefined, stateView: undefined, now: at, env: envAt(at), taste: EMPTY_TASTE, due: false, walked: [] });
        }
    };
    const worldViewAt = (at) => {
        try {
            const env = envAt(at);
            const taste = tasteNow();
            return worldViewOf(worldOf(), deps.lifeState.view(at), at, env, taste, walkedAt(at));
        }
        catch (error) {
            deps.onTrace?.(`worldView failed: ${traceText(error)}`);
            return undefined;
        }
    };
    return {
        worldBeat,
        prepareIsland,
        islandBoard,
        worldView: () => worldViewAt(now()),
        worldViewAt,
        tasteNow,
        worldOf,
        worldGo,
    };
}
export function islandDueNow(settings, world, at) {
    return islandDue(settings, world ?? emptyWorldState(), at);
}
export { ZONES, ZONE_META, islandSlotOf, routineFor };
