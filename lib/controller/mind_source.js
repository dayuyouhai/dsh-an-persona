const MIND_SOURCE_KINDS = new Set(['thought', 'thread', 'stance', 'imagine']);
export function mindSourceOf(momentSource) {
    if (momentSource === undefined)
        return undefined;
    const cut = momentSource.indexOf(':');
    if (cut <= 0)
        return undefined;
    if (!MIND_SOURCE_KINDS.has(momentSource.slice(0, cut)))
        return undefined;
    const id = momentSource.slice(cut + 1);
    return id === '' ? undefined : id;
}
