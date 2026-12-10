import { contentHashOf } from '../content_hash.js';
export const EPISODE_MAX_CHARS = 8_000;
export const EPISODE_MAX_MESSAGES = 50;
export const EPISODE_OVERLAP_MESSAGES = 1;
function asString(raw) {
    return typeof raw === 'string' ? raw : '';
}
export function episodeIndexOf(conversationId, chunkId) {
    const prefix = `e:${conversationId}:`;
    if (!chunkId.startsWith(prefix))
        return -1;
    const raw = chunkId.slice(prefix.length);
    if (!/^\d+$/.test(raw))
        return -1;
    return Number(raw);
}
export function sliceEpisodeWindows(rows) {
    const out = [];
    let start = 0;
    while (start < rows.length) {
        let end = start;
        let chars = 0;
        while (end < rows.length) {
            const row = rows[end];
            if (row === undefined)
                break;
            const text = asString(row['text']);
            const addition = text.length + (end === start ? 0 : 1);
            if (end > start &&
                (end - start >= EPISODE_MAX_MESSAGES || chars + addition > EPISODE_MAX_CHARS)) {
                break;
            }
            chars += addition;
            end += 1;
        }
        const window = rows.slice(start, end);
        const texts = [];
        const ids = [];
        let atStart = '';
        let atEnd = '';
        let personId = null;
        for (const row of window) {
            texts.push(asString(row['text']));
            ids.push(asString(row['record_id']));
            if (personId === null)
                personId = asString(row['person_id']) || null;
            const at = asString(row['at_start']);
            if (atStart === '')
                atStart = at;
            atEnd = at;
        }
        const text = texts.join('\n');
        out.push({ text, hash: contentHashOf(text), atStart, atEnd, ids, personId });
        if (end >= rows.length)
            break;
        const next = Math.max(start + 1, end - EPISODE_OVERLAP_MESSAGES);
        if (next <= start)
            break;
        start = next;
    }
    return out;
}
