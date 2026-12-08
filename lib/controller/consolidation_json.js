export function rootOf(text) {
    const trimmed = text.trim();
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start < 0 || end <= start)
        return undefined;
    try {
        const parsed = JSON.parse(trimmed.slice(start, end + 1));
        return typeof parsed === 'object' && parsed !== null ? parsed : undefined;
    }
    catch {
        return undefined;
    }
}
export function at(root, path) {
    let cursor = root;
    for (const key of path) {
        if (typeof cursor !== 'object' || cursor === null)
            return undefined;
        cursor = cursor[key];
    }
    return cursor;
}
