const SAFETY = /自杀|不想活|救命|急救|报警|出事了|受伤|流血|胸痛|呼吸困难|医院|急诊|吃药|药吃多了|我现在很危险/u;
const DIRECT = /[?？]|吗|呢|怎么|为什么|能不能|可不可以|帮我|帮忙|在吗|几点|哪里|哪个|谁|什么|多少|截止/u;
function clamp01(value) {
    return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}
function hasAny(traits, ids) {
    return ids.some((id) => traits.includes(id));
}
export function decideReplyMood(input) {
    const { settings } = input;
    if (settings.mode !== 'mood')
        return { action: 'reply', score: 1, reason: 'mode-always' };
    if (input.isOwner && !settings.ownerMood)
        return { action: 'reply', score: 1, reason: 'owner-protected' };
    if (SAFETY.test(input.text))
        return { action: 'reply', score: 1, reason: 'safety' };
    if (input.mentions)
        return { action: 'reply', score: 1, reason: 'mentioned' };
    if (DIRECT.test(input.text))
        return { action: 'reply', score: 1, reason: 'direct' };
    const cap = Math.max(0, Math.round(settings.maxConsecutiveIgnores));
    if (cap > 0 && input.consecutiveIgnores >= cap)
        return { action: 'reply', score: 1, reason: 'cap' };
    const cold = hasAny(input.traits, ['b.mod.temp.cold']);
    const quiet = hasAny(input.traits, ['b.mod.energy.in']);
    const passive = hasAny(input.traits, ['b.mod.energy.passive']);
    const base = 0.32 + 0.28 * clamp01(input.initiative) + 0.18 * clamp01(input.warmth) + 0.12 * clamp01(input.closeness);
    const load = Math.min(0.24, Math.max(0, input.recentUserMessages - 3) * 0.06);
    const traitPenalty = (cold ? 0.12 : 0) + (quiet ? 0.10 : 0) + (passive ? 0.05 : 0);
    const publicPenalty = input.isPublic ? 0.08 : 0;
    const score = Math.round(Math.min(1, Math.max(0, base - load - traitPenalty - publicPenalty)) * 1000) / 1000;
    if (score < 0.52) {
        return { action: 'skip', score, reason: cold || quiet ? 'cold-or-quiet' : 'low-score' };
    }
    return { action: 'reply', score, reason: 'in-mood' };
}
