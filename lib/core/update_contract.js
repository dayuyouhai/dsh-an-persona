export function parseVersion(value) {
    if (typeof value !== 'string')
        return null;
    const match = value.trim().replace(/^v/iu, '').match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/);
    if (match === null)
        return null;
    return {
        parts: [Number(match[1]), Number(match[2]), Number(match[3])],
        pre: match[4] === undefined ? [] : match[4].split('.'),
    };
}
function compareIdentifier(left, right) {
    const leftNumeric = /^\d+$/.test(left);
    const rightNumeric = /^\d+$/.test(right);
    if (leftNumeric && rightNumeric)
        return Number(left) - Number(right);
    if (leftNumeric)
        return -1;
    if (rightNumeric)
        return 1;
    return left < right ? -1 : left > right ? 1 : 0;
}
export function compareVersions(left, right) {
    const a = parseVersion(left);
    const b = parseVersion(right);
    if (a === null || b === null)
        return null;
    for (let index = 0; index < 3; index += 1) {
        const one = a.parts[index];
        const other = b.parts[index];
        if (one === undefined || other === undefined)
            continue;
        if (one !== other)
            return one - other;
    }
    if (a.pre.length === 0 && b.pre.length === 0)
        return 0;
    if (a.pre.length === 0)
        return 1;
    if (b.pre.length === 0)
        return -1;
    const length = Math.max(a.pre.length, b.pre.length);
    for (let index = 0; index < length; index += 1) {
        const one = a.pre[index];
        const other = b.pre[index];
        if (one === undefined)
            return -1;
        if (other === undefined)
            return 1;
        const compared = compareIdentifier(one, other);
        if (compared !== 0)
            return compared;
    }
    return 0;
}
