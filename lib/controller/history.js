import { attachmentNote } from '../memory/vector/entries.js';
export function readHistoryTurns(source, limit) {
    if (limit <= 0)
        return [];
    const page = source.recent(Math.min(100, limit * 6 + 6));
    const entries = page.map((entry) => ({ ...entry, note: attachmentNote(entry.attachments) }));
    const starts = [];
    for (let index = 0; index < entries.length; index += 1) {
        const entry = entries[index];
        if (entry === undefined || entry.role !== 'user')
            continue;
        if (index > 0 && entries[index - 1]?.role === 'user')
            continue;
        starts.push(index);
    }
    const from = starts.length < 1
        ? Math.max(0, entries.length - limit)
        : starts[Math.max(0, starts.length - limit)];
    return mergeRounds(entries.slice(from));
}
export function sessionStartOf(history, gapMs) {
    let nextAt;
    for (let index = history.length - 1; index >= 0; index -= 1) {
        const turn = history[index];
        const at = turn?.at === undefined ? Number.NaN : Date.parse(turn.at);
        if (!Number.isFinite(at))
            continue;
        if (nextAt !== undefined && nextAt - at > gapMs)
            return new Date(nextAt).toISOString();
        nextAt = at;
    }
    const first = history.find((turn) => turn.at !== undefined && turn.at !== '');
    return first?.at;
}
export function lastMeaningfulUserText(history) {
    const userTexts = history
        .filter((turn) => turn.role === 'user')
        .map((turn) => turn.text.trim())
        .filter((text) => text !== '');
    return userTexts.slice(-3).reverse().find((text) => text.length >= 3);
}
function mergeRounds(entries) {
    const out = [];
    for (const entry of entries) {
        const last = out[out.length - 1];
        const note = (entry.note ?? '').trim();
        if (last !== undefined && last.role === entry.role && last.src !== 'wake' && entry.src !== 'wake') {
            last.text = `${last.text}\n${entry.text}`;
            last.at = entry.at;
            if (note !== '') {
                last.attachmentNote = last.attachmentNote === undefined
                    ? note
                    : `${last.attachmentNote}；${note}`;
            }
            continue;
        }
        out.push({
            role: entry.role,
            text: entry.text,
            at: entry.at,
            ...(entry.why === undefined ? {} : { why: entry.why }),
            ...(entry.src === undefined ? {} : { src: entry.src }),
            ...(note === '' ? {} : { attachmentNote: note }),
        });
    }
    return out;
}
