import { dailyDiaryFinal } from '../../memory/daily_diary.js';
import { DAILY_DIARY_BACKFILL_DAYS, completedDates, dailyTarget } from './daily_schedule.js';
import { localDateKey } from '../../core/time.js';
import { createDiaryWriter } from './daily_diary_writer.js';
const DRAFT_INTERVAL_MS = 6 * 60 * 60 * 1_000;
const STATUS_DAYS = 30;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export function setupDailyDiary(deps) {
    const now = deps.now ?? (() => Date.now());
    const writer = createDiaryWriter({
        infer: deps.infer,
        mind: deps.mind,
        events: deps.events,
        knowledge: deps.knowledge,
        chat: deps.chat,
        store: deps.store,
        ...(deps.days === undefined ? {} : { days: deps.days }),
        ...(deps.weather === undefined ? {} : { weather: deps.weather }),
        ...(deps.context === undefined ? {} : { context: deps.context }),
        ...(deps.name === undefined ? {} : { name: deps.name }),
        ...(deps.observations === undefined ? {} : { observations: deps.observations }),
        ...(deps.adopt === undefined ? {} : { adopt: deps.adopt }),
        now: () => new Date(now()),
        ...(deps.onProblem === undefined ? {} : { onProblem: deps.onProblem }),
    });
    let materialCache;
    const materialDates = () => {
        const at = now();
        if (materialCache !== undefined && at - materialCache.at >= 0 && at - materialCache.at < 60_000) {
            return materialCache.dates;
        }
        const dates = new Set();
        for (const entry of deps.events.readRecent(2000)) {
            const date = localDateKey(entry.at);
            if (date !== '')
                dates.add(date);
        }
        for (const entry of deps.chat.recent(1000)) {
            const date = localDateKey(entry.at);
            if (date !== '')
                dates.add(date);
        }
        for (const entry of deps.mind.all()) {
            const date = localDateKey(entry.firstAt);
            if (date !== '')
                dates.add(date);
        }
        for (const entry of deps.knowledge.list(2000)) {
            const date = localDateKey(entry.at);
            if (date !== '')
                dates.add(date);
        }
        materialCache = { at, dates };
        return dates;
    };
    const hasMaterial = (date, material) => material.has(date) || deps.days?.get(date) !== undefined;
    const write = async (date, options) => {
        const mode = options?.mode ?? (date === localDateKey(now()) ? 'draft' : 'final');
        if (deps.beforeWrite !== undefined)
            await deps.beforeWrite();
        const result = await writer.write(date, { mode });
        if (result.kind !== 'keep')
            throw new Error(`${result.code}: ${result.message}`);
    };
    return {
        due() {
            if (deps.settings.current().enabled !== true)
                return undefined;
            const at = now();
            const target = dailyTarget(at);
            if (target !== undefined && !dailyDiaryFinal(deps.store.get(target.date))) {
                return target.date;
            }
            const material = materialDates();
            for (const date of completedDates(at, DAILY_DIARY_BACKFILL_DAYS).reverse()) {
                const entry = deps.store.get(date);
                if (entry !== undefined) {
                    if (entry.status === 'draft')
                        return date;
                    continue;
                }
                if (hasMaterial(date, material))
                    return date;
            }
            const today = localDateKey(at);
            if (dailyDiaryFinal(deps.store.get(today)))
                return undefined;
            if (!hasMaterial(today, material))
                return undefined;
            const entry = deps.store.get(today);
            if (entry === undefined)
                return today;
            const last = Date.parse(entry.at);
            return Number.isFinite(last) && at - last >= DRAFT_INTERVAL_MS ? today : undefined;
        },
        write,
        async finalize(date) {
            if (!DATE_RE.test(date))
                throw new Error('bad-date');
            if (date >= localDateKey(now()))
                throw new Error('not-past-date');
            await write(date, { mode: 'final' });
        },
        status() {
            const at = now();
            const material = materialDates();
            const pending = [];
            for (const date of completedDates(at, STATUS_DAYS, 31)) {
                const entry = deps.store.get(date);
                if (entry === undefined) {
                    if (hasMaterial(date, material))
                        pending.push({ date, status: 'missing' });
                    continue;
                }
                if (entry.status === 'draft')
                    pending.push({ date, status: 'draft' });
            }
            const recent = deps.store.list(8).map((entry) => ({
                date: entry.date,
                status: entry.status ?? 'final',
                title: entry.title,
                at: entry.at,
                keys: Array.isArray(entry.keys) ? entry.keys.slice(0, 12) : [],
            }));
            return {
                enabled: deps.settings.current().enabled === true,
                backfillDays: DAILY_DIARY_BACKFILL_DAYS,
                pending,
                recent,
            };
        },
    };
}
