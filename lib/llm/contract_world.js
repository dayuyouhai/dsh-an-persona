export function parseWorldGoRaw(raw) {
    if (typeof raw !== 'object' || raw === null)
        return undefined;
    const record = raw;
    const go = typeof record['go'] === 'string' ? record['go'].trim() : '';
    const doing = typeof record['doing'] === 'string' ? record['doing'].trim() : '';
    if (go === '')
        return undefined;
    return { go: go.slice(0, 20), ...(doing === '' ? {} : { doing: doing.slice(0, 40) }) };
}
export function parseIslandRaw(raw) {
    if (typeof raw !== 'object' || raw === null)
        return undefined;
    const clues = raw['clues'];
    if (!Array.isArray(clues))
        return undefined;
    return { clues };
}
