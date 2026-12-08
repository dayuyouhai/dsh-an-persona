export const LOOKUP_SCOPES = ['chat', 'events', 'self', 'person', 'mind', 'file', 'think', 'learn', 'records', 'summary', 'capability'];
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
    }));
}
export const HITS_TEXT_CHAR_BUDGET = 4000;
const HITS_CLIP_MIN_BUDGET = 120;
function omitNote(omitted) {
    return `…（省略 ${omitted} 字，原文可按编号展开）`;
}
function clipHitText(hit, budget) {
    const text = hit.text;
    if (budget < HITS_CLIP_MIN_BUDGET)
        return text;
    const reserve = omitNote(text.length).length;
    const available = Math.max(32, budget - reserve);
    const rows = text.split('\n');
    const filled = rows.map((row, index) => ({ row, index })).filter((item) => item.row.trim() !== '');
    if (filled.length === 0)
        return text;
    const headIndex = filled[0]?.index ?? 0;
    const tailIndex = filled.at(-1)?.index ?? 0;
    const focus = hit.focus?.trim() ?? '';
    let focusIndex = -1;
    if (focus !== '') {
        focusIndex = rows.findIndex((row) => row.trim() === focus);
        if (focusIndex < 0)
            focusIndex = rows.findIndex((row) => row.includes(focus));
    }
    if (headIndex === tailIndex) {
        const headLen = Math.floor(available * 0.65);
        const tailLen = available - headLen;
        const omitted = text.length - headLen - tailLen;
        if (omitted <= 0)
            return text;
        return `${text.slice(0, headLen)}\n${omitNote(omitted)}\n${text.slice(-tailLen)}`;
    }
    const picks = [];
    const pick = (index) => {
        if (index >= 0 && index < rows.length && !picks.includes(index))
            picks.push(index);
    };
    pick(headIndex);
    pick(focusIndex);
    pick(tailIndex);
    picks.sort((left, right) => left - right);
    const per = Math.max(32, Math.floor((available - (picks.length - 1)) / picks.length));
    const kept = picks.map((index) => {
        const row = rows[index] ?? '';
        return row.length <= per ? row : row.slice(0, per);
    });
    const keptChars = kept.reduce((sum, row) => sum + row.length, 0);
    const omitted = text.length - keptChars;
    if (omitted <= 0)
        return text;
    return `${kept.join('\n')}\n${omitNote(omitted)}`;
}
export function hitsText(hits, budget = HITS_TEXT_CHAR_BUDGET) {
    if (budget <= 0 || hits.length === 0)
        return hits.map((hit) => hit.text);
    const lines = [];
    let used = 0;
    for (const hit of hits) {
        const text = lines.length === 0 && hit.text.length > budget ? clipHitText(hit, budget) : hit.text;
        const cost = text.length + (lines.length === 0 ? 0 : 1);
        if (lines.length > 0 && used + cost > budget)
            break;
        lines.push(text);
        used += cost;
    }
    const hidden = hits.length - lines.length;
    if (hidden > 0)
        lines.push(`另有 ${hidden} 条未展开`);
    return lines;
}
