import { createHash } from 'node:crypto';
import { contentHashOf } from './content_hash.js';
import { chatKey, chunkKey } from './vector/keys.js';
export { contentHashOf } from './content_hash.js';
export const RETRIEVAL_TRACE_VERSION = 2;
export function queryHashOf(query) {
    return createHash('sha1').update(query.trim()).digest('hex').slice(0, 12);
}
export function hitTraceOf(row) {
    return {
        key: chatKey(row.at, row.role, row.text),
        ...(row.id === undefined ? {} : { id: row.id }),
        kind: 'chat',
        at: row.at,
        chars: row.text.length,
        role: row.role,
        contentHash: contentHashOf(row.text),
    };
}
export function memoryHitTraceOf(hit) {
    const isChunk = hit.id.startsWith('chunk:');
    return {
        key: isChunk ? chunkKey(hit.id.slice('chunk:'.length)) : `chat:${hit.id}`,
        ...(hit.id === '' ? {} : { id: hit.id }),
        kind: hit.kind,
        at: hit.at,
        chars: hit.text.length,
        contentHash: hit.contentHash ?? contentHashOf(hit.text),
    };
}
export function uniqueContentCount(hits) {
    return new Set(hits.map((hit) => hit.contentHash)).size;
}
export function retrievalTraceLine(trace) {
    const channels = trace.channels
        .map((channel) => {
        const suffix = channel.note === undefined ? '' : `/${channel.note}`;
        return `${channel.name} ${channel.candidates}→${channel.selected}${suffix}`;
    })
        .join('｜');
    const duplicate = trace.selected.length - trace.uniqueSelected;
    const note = trace.note === undefined ? '' : `｜${trace.note}`;
    return `候选 ${channels}｜选中 ${trace.selected.length}（唯一 ${trace.uniqueSelected}，重复 ${duplicate}）${note}`;
}
