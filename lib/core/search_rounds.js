export const MIN_SEARCH_ROUNDS = 1;
export const MAX_SEARCH_ROUNDS = 10;
export const DEFAULT_SEARCH_ROUNDS = 5;
export function clampSearchRounds(value) {
    if (!Number.isFinite(value))
        return DEFAULT_SEARCH_ROUNDS;
    return Math.min(MAX_SEARCH_ROUNDS, Math.max(MIN_SEARCH_ROUNDS, Math.round(value)));
}
