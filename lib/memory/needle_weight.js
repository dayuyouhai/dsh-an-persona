const NARROW_MIN = 3;
const NARROW_HITS = 20;
const NARROW_CHARS = 3;
const NARROW_FACTOR = 5;
export function needleWeight(count, chars) {
    const base = 1 / (1 + Math.log2(1 + Math.max(0, count)));
    const narrow = count >= NARROW_MIN && count <= NARROW_HITS && chars >= NARROW_CHARS;
    return narrow ? base * NARROW_FACTOR : base;
}
