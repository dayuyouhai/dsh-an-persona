function compactOf(text) {
    return text.replace(/[^\p{Script=Han}A-Za-z0-9]/gu, '');
}
export function sameThing(left, right) {
    const a = compactOf(left);
    const b = compactOf(right);
    if (a === '' || b === '')
        return false;
    if (a === b)
        return true;
    if (a.length < 8 || b.length < 8)
        return false;
    const bag = new Map();
    for (let index = 0; index + 1 < a.length; index += 1) {
        const gram = a.slice(index, index + 2);
        bag.set(gram, (bag.get(gram) ?? 0) + 1);
    }
    let hit = 0;
    for (let index = 0; index + 1 < b.length; index += 1) {
        const gram = b.slice(index, index + 2);
        const count = bag.get(gram) ?? 0;
        if (count > 0) {
            hit += 1;
            bag.set(gram, count - 1);
        }
    }
    return (2 * hit) / (a.length - 1 + b.length - 1) >= 0.9;
}
