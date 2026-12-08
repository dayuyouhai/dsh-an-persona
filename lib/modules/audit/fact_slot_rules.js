import { dayBefore, windowOverlap } from '../../memory/fact_rules.js';
import { slotIsSingle } from '../../memory/fact_expr.js';
export function stripPolarity(value) {
    return value.trim().toLowerCase().replace(/^!/u, '');
}
const sameValue = (left, right) => left.trim().toLowerCase() === right.trim().toLowerCase();
export function reconcileSlot(input) {
    const { slot, value, anchor, rows } = input;
    if (slot === '' || value === '')
        return { status: 'active', reasonCode: '' };
    const single = slotIsSingle(slot);
    const window = { from: anchor.from, to: anchor.to };
    const duplicate = rows.some((row) => sameValue(row.value, value)
        && windowOverlap({ from: row.validFrom, to: row.validTo }, window));
    if (duplicate)
        return { status: 'rejected', reasonCode: 'duplicate_fact' };
    const disputes = [];
    const supersedes = [];
    for (const row of rows) {
        const same = sameValue(row.value, value);
        const relevant = single ? !same : (stripPolarity(row.value) === stripPolarity(value) && !same);
        if (!relevant)
            continue;
        const otherTo = anchor.kind === 'from' && anchor.from !== '' && row.validTo === ''
            ? dayBefore(anchor.from)
            : row.validTo;
        const overlap = windowOverlap({ from: row.validFrom, to: otherTo }, window);
        if (overlap)
            disputes.push(row.id);
        else
            supersedes.push(row.id);
    }
    if (disputes.length > 0)
        return { status: 'disputed', reasonCode: 'slot_conflict', conflictIds: disputes };
    if (supersedes.length > 0)
        return { status: 'active', reasonCode: '', supersedeIds: supersedes };
    return { status: 'active', reasonCode: '' };
}
