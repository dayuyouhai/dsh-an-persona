export const RECALL_LEDGER_KEY = 'ledger:recall';
const MAX_POINTERS = 20;
const MAX_USAGE = 200;
const MAX_TEXT = 1200;
const EMPTY = { pointers: [], usage: {} };
function clip(text) {
    const trimmed = text.trim();
    return trimmed.length > MAX_TEXT ? trimmed.slice(0, MAX_TEXT) : trimmed;
}
function pruneUsage(usage) {
    const entries = Object.entries(usage);
    if (entries.length <= MAX_USAGE)
        return usage;
    const kept = entries.sort((left, right) => right[1].at - left[1].at).slice(0, MAX_USAGE);
    return Object.fromEntries(kept);
}
export function createRecallStore(ledger) {
    let memory = EMPTY;
    const state = () => {
        const read = ledger?.read(RECALL_LEDGER_KEY);
        const source = read ?? memory;
        return {
            pointers: (source.pointers ?? []).map((row) => ({ ...row, text: clip(row.text) })),
            usage: source.usage ?? {},
        };
    };
    const save = (next) => {
        const value = {
            pointers: next.pointers.slice(0, MAX_POINTERS).map((row) => ({ ...row, text: clip(row.text) })),
            usage: pruneUsage(next.usage),
        };
        memory = value;
        ledger?.update(RECALL_LEDGER_KEY, () => value);
    };
    return {
        state,
        save,
        pointers: () => state().pointers,
        note(surfaced, used) {
            const current = state();
            const byHandle = new Map(current.pointers.map((row) => [row.handle, row]));
            const now = Date.now();
            const usage = { ...current.usage };
            for (const handle of surfaced) {
                const row = byHandle.get(handle);
                if (row === undefined)
                    continue;
                const prev = usage[handle] ?? { count: 0, used: 0, at: 0 };
                usage[handle] = { ...prev, count: prev.count + 1, at: now };
            }
            for (const handle of used ?? []) {
                const row = usage[handle];
                if (row === undefined)
                    continue;
                usage[handle] = { ...row, used: row.used + 1 };
            }
            save({ ...current, usage });
        },
    };
}
