const TIC_WINDOW = 10;
const TIC_MIN_HITS = 3;
const TIC_MAX = 2;
export const VOICE_WINDOW = 60;
function segments(text) {
    return text
        .split(/[，。！？；：、\n…—~～,.!?;:]+/u)
        .map((part) => part.replace(/[」』"'）)】\]]+$/u, '').trim())
        .filter((part) => part !== '');
}
function tailsOf(text) {
    const out = [];
    for (const segment of segments(text)) {
        if (segment.length < 2)
            continue;
        out.push(segment.slice(-2));
    }
    return out;
}
function countOf(items) {
    const counts = new Map();
    for (const item of items)
        counts.set(item, (counts.get(item) ?? 0) + 1);
    return counts;
}
function ticOf(hers, others) {
    const window = hers.length;
    if (window === 0)
        return [];
    const mine = countOf(hers.flatMap((sample) => tailsOf(sample.text)));
    const base = countOf(others.flatMap((sample) => tailsOf(sample.text)));
    const floor = others.length >= 5 ? TIC_MIN_HITS : TIC_MIN_HITS + 1;
    const scored = [];
    for (const [text, hits] of mine) {
        const excess = hits - (base.get(text) ?? 0);
        if (excess < floor)
            continue;
        scored.push({ text, hits, excess, window });
    }
    return scored
        .sort((left, right) => right.excess - left.excess || right.hits - left.hits || left.text.localeCompare(right.text))
        .slice(0, TIC_MAX);
}
export function voiceTicLine(samples) {
    const hers = samples.filter((sample) => sample.role === 'persona' && sample.text.trim() !== '');
    if (hers.length === 0)
        return '';
    const others = samples.filter((sample) => sample.role === 'user' && sample.text.trim() !== '');
    const tic = ticOf(hers.slice(-TIC_WINDOW), others.slice(-TIC_WINDOW));
    if (tic.length === 0)
        return '';
    const window = tic[0]?.window ?? 0;
    const parts = tic.map((item) => `「${item.text}」${item.hits} 次`);
    return `最近 ${window} 句里，${parts.join('、')}。这轮换个说法，别顺手就用。`;
}
