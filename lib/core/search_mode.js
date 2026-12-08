export const SEARCH_MODES = ['lexical', 'hybrid', 'vector'];
export const AUTO_SEARCH_MODE = 'hybrid';
export function normalizeSearchMode(_raw) {
    return AUTO_SEARCH_MODE;
}
