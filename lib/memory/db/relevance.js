import { tokenFields } from './text.js';
export function aliveTokens(tokens, dfOf) {
    return tokens.filter((token) => {
        try {
            return dfOf(token) > 0;
        }
        catch {
            return true;
        }
    });
}
export function overlapScore(body, tokens) {
    if (tokens.length === 0)
        return 0;
    const present = new Set(tokenFields(body).bg.split(' '));
    let hits = 0;
    for (const token of tokens)
        if (present.has(token))
            hits += 1;
    return hits;
}
export function orderByOverlap(rows, tokens, textOf) {
    if (tokens.length <= 1 || rows.length <= 1)
        return rows;
    return rows
        .map((row, at) => ({ row, at, coverage: overlapScore(textOf(row), tokens) }))
        .sort((left, right) => right.coverage - left.coverage || left.at - right.at)
        .map((item) => item.row);
}
export function weightsOf(tokens, total, dfOf) {
    const size = Math.max(1, total);
    return tokens.map((token) => ({
        token,
        idf: Math.log(1 + size / (Math.max(0, dfOf(token)) + 1)),
    }));
}
export function weightedOverlap(body, weights) {
    if (weights.length === 0)
        return 0;
    const present = new Set(tokenFields(body).bg.split(' '));
    let score = 0;
    for (const weight of weights)
        if (present.has(weight.token))
            score += weight.idf;
    return score;
}
export function orderByWeighted(rows, weights, textOf) {
    if (weights.length <= 1 || rows.length <= 1)
        return rows;
    return rows
        .map((row, at) => ({ row, at, score: weightedOverlap(textOf(row), weights) }))
        .sort((left, right) => right.score - left.score || left.at - right.at)
        .map((item) => item.row);
}
