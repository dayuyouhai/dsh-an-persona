import { daySummaryFinal } from '../../memory/day_summary.js';
import { localDateKey } from '../../core/time.js';
import { completedDates, dailyTarget, DAILY_CATCHUP_DAYS } from './daily_schedule.js';
import { createDaySummaryWriter } from './day_summary_writer.js';
const LIVE_BOUNDARIES = new Set(['end', 'gap', 'mark', 'reunion']);
export function setupDaySummary(deps) {
    const now = deps.now ?? (() => Date.now());
    const writer = createDaySummaryWriter({
        infer: deps.infer,
        events: deps.events,
        store: deps.store,
        now: () => new Date(now()),
        ...(deps.weather === undefined ? {} : { weather: deps.weather }),
        ...(deps.context === undefined ? {} : { context: deps.context }),
        ...(deps.onProblem === undefined ? {} : { onProblem: deps.onProblem }),
        ...(deps.onTrace === undefined ? {} : { onTrace: deps.onTrace }),
    });
    const hasEvents = (date) => deps.events.all().some((event) => localDateKey(event.at) === date);
    const settledEmpty = new Set();
    const pendingCatchUp = (at) => completedDates(at, deps.catchUpDays ?? DAILY_CATCHUP_DAYS)
        .filter((date) => !daySummaryFinal(deps.store.get(date)) && !settledEmpty.has(date));
    const queue = [];
    let draining;
    const drain = () => {
        if (draining !== undefined)
            return draining;
        draining = (async () => {
            while (queue.length > 0) {
                const item = queue.shift();
                const result = await writer.writeSection({
                    date: item.date,
                    from: item.from,
                    to: item.to,
                    eventIds: item.eventIds,
                    ...(item.mind === undefined ? {} : { mind: item.mind }),
                    ...(item.session === undefined ? {} : { session: item.session }),
                    ...(item.newPeople === undefined ? {} : { newPeople: item.newPeople }),
                    ...(item.moments === undefined ? {} : { moments: item.moments }),
                    ...(item.life === undefined ? {} : { life: item.life }),
                });
                if (result.kind === 'error')
                    continue;
            }
        })().finally(() => {
            draining = undefined;
        });
        return draining;
    };
    const enqueue = (input) => {
        if (!deps.enabled())
            return;
        if (input.boundary !== undefined && !LIVE_BOUNDARIES.has(input.boundary))
            return;
        if (input.eventIds.length === 0)
            return;
        const atMs = Date.parse(input.at);
        if (!Number.isFinite(atMs))
            return;
        const date = localDateKey(atMs);
        if (daySummaryFinal(deps.store.get(date)))
            return;
        queue.push({ ...input, date });
        void drain();
    };
    return {
        due() {
            if (!deps.enabled())
                return undefined;
            const at = now();
            const target = dailyTarget(at);
            if (target !== undefined && !daySummaryFinal(deps.store.get(target.date)) && hasEvents(target.date))
                return target.date;
            const catches = pendingCatchUp(at);
            return catches[0];
        },
        append: enqueue,
        appendBatch(result, batch) {
            const byDate = new Map();
            for (const event of result.written ?? []) {
                const date = localDateKey(Date.parse(event.at));
                const list = byDate.get(date) ?? [];
                list.push(event);
                byDate.set(date, list);
            }
            for (const [date, events] of byDate) {
                const first = events[0];
                const last = events[events.length - 1];
                enqueue({
                    at: date === localDateKey(Date.parse(batch.to)) ? batch.to : last.at,
                    from: first.from ?? first.at,
                    to: last.to ?? last.at,
                    eventIds: events.map((event) => event.id),
                    boundary: batch.boundary,
                });
            }
        },
        async write(date) {
            if (deps.beforeWrite !== undefined)
                await deps.beforeWrite();
            await drain();
            const result = await writer.writeFinal(date);
            if (result.kind === 'keep' || result.kind === 'empty') {
                if (result.kind === 'empty')
                    settledEmpty.add(date);
                return;
            }
            throw new Error(`${result.code}: ${result.message}`);
        },
    };
}
