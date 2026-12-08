import { planNeedles, planQuery } from './query_plan.js';
export function compareAt(left, right) {
    const byTime = left.at.localeCompare(right.at);
    return byTime !== 0 ? byTime : left.id.localeCompare(right.id);
}
function toChat(row) {
    return { id: row.id ?? '', at: row.at, role: row.role, text: row.text };
}
export function mergeChats(rows) {
    const byId = new Map();
    for (const row of rows) {
        const id = row.id ?? '';
        if (id === '' || row.text.trim() === '')
            continue;
        if (!byId.has(id))
            byId.set(id, toChat(row));
    }
    return [...byId.values()].sort(compareAt);
}
export function needsOf(query) {
    return query.trim() === '' ? [] : planNeedles(planQuery(query));
}
export function matchesText(text, needles) {
    if (needles.length === 0)
        return true;
    const flat = text.toLowerCase();
    return needles.some((needle) => needle !== '' && flat.includes(needle.toLowerCase()));
}
export function selectQuotes(rows, query, max, sessions) {
    const needles = needsOf(query);
    const chosen = [];
    const seen = new Set();
    const add = (row) => {
        if (row === undefined || chosen.length >= max || seen.has(row.id))
            return;
        seen.add(row.id);
        chosen.push(row);
    };
    if (needles.length > 0) {
        rows.forEach((row, index) => {
            if (chosen.length >= max || !matchesText(row.text, needles))
                return;
            add(rows[index - 1]);
            add(row);
            add(rows[index + 1]);
        });
    }
    else {
        for (const session of sessions) {
            const inside = rows.filter((row) => row.at >= session.from && row.at <= session.to);
            add(inside[0]);
            if (inside.length > 1)
                add(inside[inside.length - 1]);
            if (chosen.length >= max)
                break;
        }
    }
    for (let index = rows.length - 1; index >= 0; index -= 1) {
        if (chosen.length >= max)
            break;
        add(rows[index]);
    }
    return chosen.sort(compareAt);
}
