import { lineHits } from './lookup_kernel.js';
import { summaryQuery } from './summary_index.js';
import { buildSummaryPackets } from './summary_packet.js';
import { renderSummaryPacket } from './summary_packet_text.js';
export function renderSummary(ctx) {
    if (ctx.audience !== 'owner' || ctx.deps.summary === undefined)
        return [];
    const query = summaryQuery(ctx.query);
    const packets = buildSummaryPackets({
        index: ctx.deps.summary,
        chat: ctx.deps.chat,
        ...(ctx.deps.chatById === undefined ? {} : { chatById: ctx.deps.chatById }),
        query,
        ...(ctx.since === undefined ? {} : { since: ctx.since }),
        ...(ctx.until === undefined ? {} : { until: ctx.until }),
        limit: ctx.limit,
    });
    return lineHits(ctx, packets.map((packet) => ({
        text: renderSummaryPacket(packet),
        id: packet.key,
        at: packet.from,
        focus: packet.focus,
        provenance: 'derived',
        score: packet.matchCount,
        coverage: packet.coverage,
        children: packet.chats.map((chat) => ({
            kind: 'chat',
            id: chat.id,
            at: chat.at,
            text: chat.text,
            role: chat.role,
        })),
    })));
}
