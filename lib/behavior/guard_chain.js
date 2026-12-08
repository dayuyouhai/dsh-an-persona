export function runGuards(action, ctx, guards) {
    const ordered = [...guards].sort((left, right) => left.order - right.order);
    const verdicts = [];
    for (const guard of ordered) {
        try {
            verdicts.push(guard.check(action, ctx));
        }
        catch (error) {
            verdicts.push({
                name: guard.name,
                verdict: 'reject',
                reason: 'guard-error',
                detail: error instanceof Error ? error.message : String(error),
            });
        }
    }
    const rejections = verdicts.filter((verdict) => verdict.verdict === 'reject');
    return { allowed: rejections.length === 0, verdicts, rejections };
}
