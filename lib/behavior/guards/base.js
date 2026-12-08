export function pass(name, detail) {
    return detail === undefined ? { name, verdict: 'pass' } : { name, verdict: 'pass', detail };
}
export function reject(name, reason, detail) {
    return detail === undefined
        ? { name, verdict: 'reject', reason }
        : { name, verdict: 'reject', reason, detail };
}
