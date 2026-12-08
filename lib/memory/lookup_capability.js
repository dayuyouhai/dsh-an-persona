import { capabilityDirectory, searchCapabilities } from '../core/capability_table.js';
import { lineHits } from './lookup_kernel.js';
export function renderCapability(ctx) {
    const { query, limit } = ctx;
    if (query.trim() === '')
        return lineHits(ctx, capabilityDirectory().map((text) => ({ text })));
    const hits = searchCapabilities(query, limit);
    if (hits.length === 0)
        return [];
    return lineHits(ctx, hits.flatMap((entry) => [
        { text: `【${entry.id}｜${entry.name}】${entry.when}`, id: entry.id },
        ...entry.brief.split('\n').filter((line) => line !== '').map((text) => ({ text, id: entry.id })),
        ...entry.detail.map((text) => ({ text, id: entry.id })),
    ]));
}
