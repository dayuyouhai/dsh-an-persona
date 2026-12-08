const INDEX_REF = /^#?(\d{1,2})$/u;
export function resolveUsedRefs(used, handles) {
    if (used === undefined)
        return undefined;
    return used
        .map((ref) => {
        const matched = INDEX_REF.exec(ref.trim());
        if (matched === null)
            return ref;
        return handles[Number(matched[1]) - 1] ?? '';
    })
        .filter((ref) => ref !== '');
}
