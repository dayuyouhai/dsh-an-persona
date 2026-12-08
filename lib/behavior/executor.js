export function planExecution(action) {
    if (action.kind === 'silent') {
        return { kind: 'silent', segments: [], totalChars: 0 };
    }
    const segments = action.segments.filter((segment) => segment.trim() !== '');
    if (segments.length === 0) {
        return { kind: 'silent', segments: [], totalChars: 0, reason: 'empty-action' };
    }
    return {
        kind: 'speak',
        segments,
        totalChars: segments.reduce((sum, segment) => sum + segment.length, 0),
    };
}
