export function fuseRanked(channels, keyOf, limit, k = 60) {
    if (limit <= 0)
        return [];
    const fused = new Map();
    const order = [];
    for (const channel of channels) {
        const weight = channel.weight ?? 1;
        channel.items.forEach((item, rank) => {
            const key = keyOf(item);
            if (key === '')
                return;
            const score = weight / (k + rank + 1);
            const prior = fused.get(key);
            if (prior === undefined) {
                fused.set(key, { item, score, channels: [channel.name] });
                order.push(key);
                return;
            }
            prior.score += score;
            if (!prior.channels.includes(channel.name))
                prior.channels.push(channel.name);
        });
    }
    return order
        .map((key) => fused.get(key))
        .filter((hit) => hit !== undefined)
        .sort((left, right) => right.score - left.score)
        .slice(0, limit);
}
export function fuseWeighted(channels, keyOf, limit) {
    if (limit <= 0)
        return [];
    const fused = new Map();
    const order = [];
    for (const channel of channels) {
        const weight = channel.weight ?? 1;
        channel.items.forEach((item, rank) => {
            const key = keyOf(item);
            if (key === '')
                return;
            const score = weight + 0.001 / (rank + 1);
            const prior = fused.get(key);
            if (prior === undefined) {
                fused.set(key, { item, score, channels: [channel.name] });
                order.push(key);
                return;
            }
            prior.score += score;
            if (!prior.channels.includes(channel.name))
                prior.channels.push(channel.name);
        });
    }
    return order
        .map((key) => fused.get(key))
        .filter((hit) => hit !== undefined)
        .sort((left, right) => right.score - left.score)
        .slice(0, limit);
}
