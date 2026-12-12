function clamp01(value) {
    if (!Number.isFinite(value))
        return 0;
    return Math.max(0, Math.min(1, value));
}
function trait(input, name) {
    return input.traits.includes(name) ? 1 : 0;
}
export function decideSpeakUrge(input) {
    if (input.hasPending)
        return 1;
    const initiative = clamp01(input.initiative);
    const curiosity = clamp01(input.curiosity);
    const warmth = clamp01(input.warmth);
    const closeness = clamp01(input.closeness);
    const cold = trait(input, 'b.mod.temp.cold');
    const quiet = trait(input, 'b.mod.energy.in');
    const passive = trait(input, 'b.mod.energy.passive');
    const load = Math.min(0.20, Math.max(0, Math.round(input.recentUserMessages) - 3) * 0.05);
    const urge = 0.08
        + 0.35 * initiative
        + 0.20 * curiosity
        + 0.12 * warmth
        + 0.10 * closeness
        - 0.12 * cold
        - 0.08 * quiet
        - 0.05 * passive
        - load;
    return Math.max(0, Math.min(0.80, urge));
}
