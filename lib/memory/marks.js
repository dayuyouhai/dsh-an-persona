import { LEDGER_KEYS } from './db/ledger.js';
const CAP = 200;
const MAX_TITLE = 60;
function normalize(raw) {
    if (typeof raw !== 'object' || raw === null)
        return { version: 1, marks: [] };
    const rows = raw.marks;
    const marks = [];
    if (Array.isArray(rows)) {
        for (const row of rows) {
            if (typeof row !== 'object' || row === null)
                continue;
            const record = row;
            const at = typeof record['at'] === 'string' ? record['at'] : '';
            const title = typeof record['title'] === 'string' ? record['title'].trim() : '';
            if (at === '' || title === '')
                continue;
            const basedOn = Array.isArray(record['basedOn'])
                ? record['basedOn'].filter((item) => typeof item === 'string')
                : [];
            marks.push({ at, title, basedOn });
        }
    }
    return { version: 1, marks };
}
export function createMarkLog(ledger, now = () => new Date()) {
    const read = () => normalize(ledger.read(LEDGER_KEYS.marks));
    return {
        append(input) {
            const title = input.title.trim().slice(0, MAX_TITLE);
            if (title === '')
                return;
            const mark = {
                at: input.at ?? now().toISOString(),
                title,
                basedOn: input.basedOn ?? [],
            };
            ledger.update(LEDGER_KEYS.marks, (prev) => {
                const state = normalize(prev);
                return { version: 1, marks: [...state.marks, mark].slice(-CAP) };
            });
        },
        pending(afterAt) {
            return read().marks.filter((mark) => mark.at > afterAt);
        },
        count() {
            return read().marks.length;
        },
    };
}
