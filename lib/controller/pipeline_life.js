export function applyLifePatches(deps, patches, context) {
    if (deps.applyLifeState === undefined || patches === undefined)
        return undefined;
    try {
        deps.applyLifeState(patches, context);
        return undefined;
    }
    catch (error) {
        return error instanceof Error ? error.message : String(error);
    }
}
