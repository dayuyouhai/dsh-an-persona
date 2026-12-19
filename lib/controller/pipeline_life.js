export function applyLifePatches(deps, parsed, context) {
    let lifeError;
    if (deps.applyLifeState !== undefined && parsed.life !== undefined) {
        try {
            deps.applyLifeState(parsed.life, context);
        }
        catch (error) {
            lifeError = error instanceof Error ? error.message : String(error);
        }
    }
    if (deps.worldBeat !== undefined && (parsed.world !== undefined || parsed.island !== undefined)) {
        try {
            deps.worldBeat({
                ...(parsed.world === undefined ? {} : { world: parsed.world }),
                ...(parsed.island === undefined ? {} : { island: parsed.island }),
            });
        }
        catch {
        }
    }
    return lifeError;
}
