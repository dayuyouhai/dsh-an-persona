export function bigramsOf(text) {
    const flat = text.replace(/[^\p{Script=Han}A-Za-z0-9]+/gu, '');
    const chars = Array.from(flat);
    const out = [];
    const seen = new Set();
    for (let index = 0; index + 2 <= chars.length; index += 1) {
        const first = chars[index];
        const second = chars[index + 1];
        if (first === undefined || second === undefined)
            continue;
        const gram = first + second;
        if (seen.has(gram))
            continue;
        seen.add(gram);
        out.push(gram);
    }
    return out;
}
export function bigramSetOf(text) {
    return new Set(bigramsOf(text));
}
