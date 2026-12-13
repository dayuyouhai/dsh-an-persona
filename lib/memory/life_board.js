import { isOpenState } from '../core/life_triage.js';
const DAY_MS = 24 * 60 * 60 * 1000;
export function buildLifeBoard(cases, now) {
    const cutoff = now - DAY_MS;
    return cases
        .filter((item) => isOpenState(item.state)
        || (item.state === 'done'
            && Number.isFinite(Date.parse(item.lastTouchedAt))
            && Date.parse(item.lastTouchedAt) >= cutoff))
        .map((item) => ({
        ref: item.ref,
        state: item.state,
        text: item.text,
        at: item.lastTouchedAt,
        ...(item.nextReviewAt === undefined ? {} : { nextReviewAt: item.nextReviewAt }),
    }));
}
