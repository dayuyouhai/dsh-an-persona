export async function capabilitiesView(deps) {
    const visionCfg = deps.visionSettings.current();
    const custom = deps.visionSettings.visionModel();
    const snapshot = await deps.capabilities?.();
    const customSnapshot = custom === undefined
        ? undefined
        : await deps.capabilities?.(custom.provider, custom.model);
    const defaultSees = await deps.supportsVision();
    const vision = defaultSees === true || custom !== undefined;
    const visionRouting = true;
    const errors = {
        ...(snapshot?.errors ?? {}),
        ...(customSnapshot?.errors?.image === undefined ? {} : { customVision: customSnapshot.errors.image }),
    };
    return {
        ok: true,
        vision,
        visionRouting,
        visionModel: custom === undefined ? null : custom,
        imageMaxMb: visionCfg.send.maxMb,
        autoCompress: visionCfg.send.autoCompress,
        image: snapshot?.image,
        file: snapshot?.file,
        fileMode: snapshot?.fileMode,
        search: snapshot?.search,
        searchMode: snapshot?.searchMode,
        checkedAt: snapshot?.checkedAt,
        ...(Object.keys(errors).length === 0 ? {} : { errors }),
    };
}
