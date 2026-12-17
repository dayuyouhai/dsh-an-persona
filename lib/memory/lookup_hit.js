export const LOOKUP_SCOPES = ['chat', 'events', 'self', 'fact', 'person', 'mind', 'file', 'think', 'learn', 'records', 'summary', 'capability'];
export const LOOKUP_SCOPE_NAMES = ['all', ...LOOKUP_SCOPES];
export const LOOKUP_KINDS = LOOKUP_SCOPES;
export function lineHits(ctx, lines) {
    return lines.map((line) => ({
        kind: ctx.kind,
        id: line.id ?? '',
        sourceScope: line.sourceScope ?? ctx.sourceScope,
        personId: line.personId ?? ctx.personId,
        at: line.at ?? '',
        text: line.text,
        ...(line.focus === undefined ? {} : { focus: line.focus }),
        ...(line.focusKey === undefined ? {} : { focusKey: line.focusKey }),
        ...(line.provenance === undefined ? {} : { provenance: line.provenance }),
        ...(line.contentHash === undefined ? {} : { contentHash: line.contentHash }),
        ...(line.children === undefined ? {} : { children: line.children }),
        ...(line.coverage === undefined ? {} : { coverage: line.coverage }),
        ...(line.score === undefined ? {} : { score: line.score }),
        ...(line.evidence === undefined ? {} : { evidence: line.evidence }),
        ...(line.trusted === true ? { trusted: true } : {}),
        ...(line.card === undefined ? {} : { card: line.card }),
    }));
}
