const SILENT = { kind: 'silent', segments: [], totalChars: 0 };
export async function applyMomentFactGate(input) {
    const { plan, action, momentSource, feed, gate } = input;
    if (gate === undefined
        || feed.momentSources === undefined
        || plan.kind !== 'speak'
        || plan.segments.length === 0) {
        return { plan, action };
    }
    const rows = {
        messages: plan.segments,
        ...(momentSource === undefined ? {} : { source: momentSource }),
        sources: feed.factSources ?? [],
        evidence: feed.factEvidence ?? [],
    };
    try {
        const result = await gate(rows);
        if (result.ok)
            return { plan, action };
        const reason = result.reason ?? 'fact';
        return {
            plan: { ...SILENT, reason },
            action: { kind: 'silent', segments: [], chars: 0 },
            rejection: { name: 'fact', verdict: 'reject', reason },
        };
    }
    catch {
        return { plan, action };
    }
}
