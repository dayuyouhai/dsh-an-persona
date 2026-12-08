import { chatKey } from './vector/keys.js';
export const CONTEXT_BEFORE = 8;
export const CONTEXT_AFTER_MAX = 3;
export const SEGMENT_GAP_MS = 10 * 60_000;
function keyOf(row) {
    return chatKey(row.at, row.role, row.text);
}
function gapOf(left, right) {
    const from = Date.parse(left.at);
    const to = Date.parse(right.at);
    if (Number.isNaN(from) || Number.isNaN(to))
        return Number.POSITIVE_INFINITY;
    return to - from;
}
export function segmentAround(rows, hitKey) {
    const sorted = [...rows].sort((left, right) => left.at.localeCompare(right.at));
    const at = sorted.findIndex((row) => keyOf(row) === hitKey);
    if (at < 0)
        return sorted;
    let start = at;
    while (start > 0 &&
        at - start < CONTEXT_BEFORE &&
        gapOf(sorted[start - 1], sorted[start]) <= SEGMENT_GAP_MS) {
        start -= 1;
    }
    let end = at;
    while (end + 1 < sorted.length &&
        end - at < CONTEXT_AFTER_MAX &&
        gapOf(sorted[end], sorted[end + 1]) <= SEGMENT_GAP_MS) {
        end += 1;
    }
    return sorted.slice(start, end + 1);
}
