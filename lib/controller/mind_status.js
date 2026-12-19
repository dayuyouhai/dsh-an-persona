import { IMAGINE_DAILY_TARGET, imagineRhythm } from './imagine_rhythm.js';
export function buildMindStatus(deps) {
    const rhythm = imagineRhythm(deps.entries, deps.now);
    const lastMs = rhythm.lastAt === undefined ? undefined : Date.parse(rhythm.lastAt);
    const lastHoursAgo = lastMs === undefined || Number.isNaN(lastMs)
        ? undefined
        : Math.round(10 * Math.max(0, deps.now - lastMs) / 3600_000) / 10;
    return {
        evolve: deps.evolve,
        imagine: {
            todayCount: rhythm.todayCount,
            target: IMAGINE_DAILY_TARGET,
            ...(rhythm.lastAt === undefined ? {} : { lastAt: rhythm.lastAt }),
            ...(lastHoursAgo === undefined ? {} : { lastHoursAgo }),
            due: rhythm.due,
        },
    };
}
