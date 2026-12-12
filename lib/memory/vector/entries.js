import { chatKey, chunkKey, eventKey, fileKey, learnKey, mindKey, recordKey, subjectiveKey } from './keys.js';
export function fileText(row) {
    const caption = row.caption === undefined ? '' : row.caption.trim();
    const excerpt = row.excerpt === undefined ? '' : row.excerpt.trim();
    const context = row.context === undefined ? '' : row.context.trim();
    return [caption, excerpt, context, row.name].filter((part) => part !== '').join(' ');
}
export function attachmentNote(attachments) {
    const notes = [];
    for (const item of attachments ?? []) {
        const caption = item.caption === undefined ? '' : item.caption.trim();
        notes.push(item.kind === 'image'
            ? caption === '' ? '一张图' : `一张图：${caption}`
            : `一个文件「${item.name}」`);
    }
    return notes.join('；');
}
export function eventText(row) {
    return `${row.title} ${row.what} ${(row.entities ?? []).join(' ')}`.trim();
}
export function mindText(row) {
    return `${row.text} ${row.why ?? ''}`.trim();
}
export function chatText(row) {
    const note = attachmentNote(row.attachments);
    return note === '' ? row.text : `${row.text} ${note}`.trim();
}
export function subjectiveText(row) {
    return row.value;
}
export function chatEntry(row) {
    return { key: chatKey(row.at, row.role, row.text), text: chatText(row) };
}
export function eventEntry(row) {
    return { key: eventKey(row.id, row.at, row.title), text: eventText(row) };
}
export function mindEntry(row) {
    return { key: mindKey(row.id, row.text), text: mindText(row) };
}
export function subjectiveEntry(row) {
    return { key: subjectiveKey(row.key, row.at), text: subjectiveText(row) };
}
export function fileEntry(row) {
    return { key: fileKey(row.id), text: fileText(row) };
}
export function recordEntry(row) {
    return { key: recordKey(row.kind, row.id, row.text), text: row.text };
}
export function chunkEntry(row) {
    return { key: chunkKey(row.id), text: row.text };
}
export function learnText(row) {
    return [
        row.title,
        row.content,
        row.insight ?? '',
        row.idea ?? '',
        row.usage ?? '',
        row.topicLabel ?? '',
        row.seriesLabel ?? '',
        row.domain ?? '',
        (row.tags ?? []).join(' '),
        row.source.name,
        row.source.kind === 'url' ? (row.source.url ?? '') : '',
        row.source.path ?? '',
        ...(row.source.sources ?? []).map((item) => item.title),
    ].filter((part) => part.trim() !== '').join(' ');
}
export function learnEntry(row) {
    return { key: learnKey(row.id), text: learnText(row) };
}
export function asChatTail(source) {
    const tail = source;
    return typeof tail.sinceRid === 'function' && typeof tail.maxRid === 'function' ? tail : undefined;
}
export function scopeEntries(scope, sources) {
    switch (scope) {
        case 'chat':
            return sources.chat().map(chatEntry);
        case 'chunk':
            return sources.chunk().map(chunkEntry);
        case 'events':
            return sources.events().map(eventEntry);
        case 'mind':
            return sources.mind().map(mindEntry);
        case 'subjective':
            return sources.subjective().map(subjectiveEntry);
        case 'file':
            return sources.file().map(fileEntry);
        case 'learn':
            return sources.learn().filter((row) => row.sourceMissing !== true).map(learnEntry);
        case 'records':
            return (sources.records?.() ?? []).map(recordEntry);
    }
}
