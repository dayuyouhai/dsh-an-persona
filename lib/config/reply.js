export const REPLY_DEFAULTS = {
    mode: 'always',
    ownerMood: false,
    maxConsecutiveIgnores: 2,
};
function recordOf(input) {
    return typeof input === 'object' && input !== null && !Array.isArray(input)
        ? input
        : {};
}
export function resolveReplySettings(input) {
    const row = recordOf(input);
    const mode = row['mode'] === 'mood' ? 'mood' : 'always';
    const ownerMood = row['ownerMood'] === true;
    const rawMax = typeof row['maxConsecutiveIgnores'] === 'number'
        ? row['maxConsecutiveIgnores']
        : Number(row['maxConsecutiveIgnores']);
    const maxConsecutiveIgnores = Number.isFinite(rawMax)
        ? Math.min(5, Math.max(0, Math.round(rawMax)))
        : REPLY_DEFAULTS.maxConsecutiveIgnores;
    return { mode, ownerMood, maxConsecutiveIgnores };
}
