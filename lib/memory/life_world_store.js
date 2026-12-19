import { LEDGER_KEYS } from './db/ledger.js';
import { emptyLifeState } from '../core/life.js';
import { localDateKey } from '../core/time.js';
import { ZONE_META, emptyWorldState, islandSlotOf } from '../core/world.js';
import { randomUUID } from 'node:crypto';
function clock(now) {
    return new Date(now).toISOString();
}
function rowId(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${randomUUID().slice(0, 8)}`;
}
export function createLifeWorldWrites(handle, ledger) {
    const updateState = (now, work) => {
        ledger.update(LEDGER_KEYS.life, (current) => {
            const day = localDateKey(now);
            const base = current === undefined ? emptyLifeState(day) : current;
            const state = {
                ...base,
                day,
                queue: Array.isArray(base.queue) ? base.queue.slice(0, 6) : [],
                circuit: {
                    failures: Number.isFinite(base.circuit?.failures) ? (base.circuit?.failures ?? 0) : 0,
                    ...(base.circuit?.until === undefined ? {} : { until: base.circuit.until }),
                },
            };
            work(state);
            return state;
        });
    };
    const setIsland = (input, now) => {
        updateState(now, (state) => {
            const prevWorld = state.world ?? emptyWorldState();
            const prev = prevWorld.clues.length > 0
                ? prevWorld.clues.map((clue) => `${ZONE_META[clue.zone].name}：${clue.title}`.slice(0, 40))
                : prevWorld.prev;
            state.world = {
                ...prevWorld,
                day: input.day,
                generatedAt: clock(now),
                attempts: 0,
                lastError: undefined,
                clues: input.clues,
                prev,
                news: input.news,
                newsDay: input.day,
            };
        });
    };
    const setNews = (day, news, tried, now) => {
        updateState(now, (state) => {
            const prevWorld = state.world ?? emptyWorldState();
            state.world = { ...prevWorld, news, newsDay: day, newsTried: tried };
        });
    };
    const noteIslandAttempt = (error, now) => {
        updateState(now, (state) => {
            const prevWorld = state.world ?? emptyWorldState();
            const slot = islandSlotOf(now);
            const attempts = prevWorld.triedSlot === slot ? prevWorld.attempts + 1 : 1;
            state.world = {
                ...prevWorld,
                triedSlot: slot,
                attempts,
                lastAttemptAt: clock(now),
                lastError: error === undefined ? undefined : error.slice(0, 120),
            };
        });
    };
    const worldMove = (input) => {
        const stamp = clock(input.at);
        updateState(input.at, (state) => {
            const prevWorld = state.world ?? emptyWorldState();
            const clues = prevWorld.clues.map((clue) => (clue.id === input.clueId && clue.exploredAt === undefined ? { ...clue, exploredAt: stamp } : clue));
            state.world = { ...prevWorld, clues };
        });
        const db = handle?.db;
        if (db === undefined)
            return;
        try {
            const record = `去了${input.zoneName}${input.doing === undefined ? '' : `，${input.doing}`}`;
            db.prepare('INSERT INTO life_steps (id, at, activity, place, phase, action, kind, ref, result, case_ref, decision, from_state, to_state, note, next_review_at, created_at) VALUES (?, ?, ?, ?, 0, \'go\', \'world\', ?, \'\', \'\', \'\', \'\', \'\', ?, \'\', ?)').run(rowId('world'), stamp, input.doing ?? '', input.zoneName.slice(0, 20), input.clueId ?? '', record.slice(0, 80), stamp);
        }
        catch {
        }
    };
    return { setIsland, setNews, noteIslandAttempt, worldMove };
}
