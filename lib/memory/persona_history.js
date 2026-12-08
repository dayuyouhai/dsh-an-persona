export function historyRows(index) {
    return (index?.entries ?? []).map((entry) => ({
        version: entry.stateVersion,
        packageVersion: entry.packageVersion,
        at: entry.at,
        reason: entry.reason,
        note: entry.note ?? '',
    }));
}
