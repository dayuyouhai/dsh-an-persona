export function createMemoryJobStateStore() {
    const rows = new Map();
    const row = (id) => {
        const current = rows.get(id);
        if (current !== undefined)
            return current;
        const next = { id, status: 'idle', attempts: 0 };
        rows.set(id, next);
        return next;
    };
    return {
        all: () => new Map([...rows].map(([id, value]) => [id, { ...value }])),
        begin: (id, at) => {
            const current = row(id);
            rows.set(id, {
                ...current,
                status: 'running',
                lastStartedAt: at,
                runningSince: at,
                nextRetryAt: undefined,
                lastError: undefined,
            });
        },
        complete: (id, at) => {
            const current = row(id);
            rows.set(id, {
                ...current,
                status: 'idle',
                attempts: 0,
                lastFinishedAt: at,
                nextRetryAt: undefined,
                lastError: undefined,
                runningSince: undefined,
            });
        },
        fail: (id, at, error, nextRetryAt, dead) => {
            const current = row(id);
            rows.set(id, {
                ...current,
                status: dead ? 'dead' : 'retry',
                attempts: current.attempts + 1,
                lastFinishedAt: at,
                lastError: error,
                nextRetryAt,
                runningSince: undefined,
            });
        },
        skip: (id, at, nextRetryAt) => {
            const current = row(id);
            rows.set(id, {
                ...current,
                status: 'retry',
                lastFinishedAt: at,
                nextRetryAt,
                lastError: undefined,
                runningSince: undefined,
            });
        },
        release: (id, at, error) => {
            const current = row(id);
            rows.set(id, {
                ...current,
                status: 'retry',
                lastFinishedAt: at,
                lastError: error,
                nextRetryAt: at,
                runningSince: undefined,
            });
        },
        reset: (id) => {
            rows.delete(id);
        },
        recover: (at) => {
            for (const [id, current] of rows) {
                if (current.status !== 'running')
                    continue;
                rows.set(id, {
                    ...current,
                    status: 'retry',
                    nextRetryAt: at,
                    lastError: 'process-restarted',
                    runningSince: undefined,
                });
            }
        },
        revive: (id, at, attempts) => {
            const current = row(id);
            rows.set(id, {
                ...current,
                status: 'retry',
                attempts,
                nextRetryAt: at,
                lastError: undefined,
                runningSince: undefined,
            });
        },
    };
}
