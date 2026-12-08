const MASK = (1n << 64n) - 1n;
const FNV_OFFSET = 14695981039346656037n;
const FNV_PRIME = 1099511628211n;
function tokenHash(token) {
    let hash = FNV_OFFSET;
    for (let index = 0; index < token.length; index += 1) {
        hash ^= BigInt(token.charCodeAt(index));
        hash = (hash * FNV_PRIME) & MASK;
    }
    return hash;
}
function tokensOf(text) {
    const normalized = text.replace(/[\s\p{P}\p{S}]+/gu, '').toLowerCase();
    if (normalized === '')
        return [];
    const tokens = [];
    const latin = normalized.match(/[a-z0-9]+/g) ?? [];
    for (const word of latin) {
        if (word.length >= 2)
            tokens.push(`w:${word}`);
    }
    let cjk = 0;
    for (let index = 0; index < normalized.length - 1; index += 1) {
        const pair = normalized.slice(index, index + 2);
        if (/[\u3400-\u9fff]/.test(pair[0] ?? '') && /[\u3400-\u9fff]/.test(pair[1] ?? '')) {
            tokens.push(`b:${pair}`);
            cjk += 1;
        }
    }
    if (cjk === 0)
        tokens.push(`c:${normalized}`);
    return tokens;
}
export function simhash64(text) {
    const tokens = tokensOf(text);
    if (tokens.length === 0)
        return 0n;
    const counts = new Array(64).fill(0);
    for (const token of tokens) {
        const hash = tokenHash(token);
        for (let bit = 0; bit < 64; bit += 1) {
            counts[bit] = (counts[bit] ?? 0) + ((hash >> BigInt(bit)) & 1n ? 1 : -1);
        }
    }
    let fingerprint = 0n;
    for (let bit = 0; bit < 64; bit += 1) {
        if ((counts[bit] ?? 0) > 0)
            fingerprint |= 1n << BigInt(bit);
    }
    return fingerprint;
}
export function hamming64(left, right) {
    let value = (left ^ right) & MASK;
    let distance = 0;
    while (value !== 0n) {
        value &= value - 1n;
        distance += 1;
    }
    return distance;
}
export function distinctChars(text) {
    return new Set(text.replace(/[\s\p{P}\p{S}]+/gu, '')).size;
}
export function nearDuplicateHash(left, right, leftLength, rightLength, diversity = 64) {
    const shorter = Math.min(leftLength, rightLength);
    const longer = Math.max(leftLength, rightLength);
    if (diversity < 12)
        return false;
    if (shorter < 40 || longer === 0)
        return false;
    if (shorter / longer < 0.75)
        return false;
    return hamming64(left, right) <= 3;
}
