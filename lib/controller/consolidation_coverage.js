export function entriesFor(chat, limit, consolidatedAt) {
    let page = chat.page({ limit });
    let entries = page.messages;
    let pages = 0;
    while (page.hasMore === true &&
        consolidatedAt !== '' &&
        entries.length > 0 &&
        (entries[0]?.at ?? '') > consolidatedAt &&
        pages < 4) {
        const before = entries[0]?.id;
        if (before === undefined)
            break;
        page = chat.page({ limit, before });
        entries = [...page.messages, ...entries];
        pages += 1;
    }
    return entries;
}
export function pendingRuns(entries, isPending, consolidatedAt) {
    const runs = [];
    let run;
    let previousAt = '';
    for (const entry of entries) {
        if (isPending(entry.at)) {
            if (run === undefined) {
                run = {
                    entries: [],
                    previousAt: previousAt === '' ? consolidatedAt : previousAt,
                    insideHole: false,
                };
            }
            run.entries.push(entry);
        }
        else {
            if (run !== undefined) {
                run.insideHole = consolidatedAt !== '' && Date.parse(run.entries[0]?.at ?? '') <= Date.parse(consolidatedAt);
                runs.push(run);
                run = undefined;
            }
            previousAt = entry.at;
        }
    }
    if (run !== undefined) {
        run.insideHole = consolidatedAt !== '' && Date.parse(run.entries[0]?.at ?? '') <= Date.parse(consolidatedAt);
        runs.push(run);
    }
    return runs;
}
export function uncoveredRanges(turns, coveredTo, readTo) {
    if (coveredTo === '' || readTo === '' || coveredTo >= readTo)
        return [];
    const after = turns.filter((turn) => turn.at > coveredTo);
    if (after.length === 0)
        return [];
    if (!after.some((turn) => turn.role === 'user'))
        return [];
    return [{ from: after[0]?.at ?? coveredTo, to: readTo }];
}
function spanOf(event) {
    const from = Date.parse(event.from ?? event.at ?? '');
    const to = Date.parse(event.to ?? event.at ?? '');
    if (!Number.isFinite(from) || !Number.isFinite(to))
        return undefined;
    return from <= to ? [from, to] : [to, from];
}
function spansOf(events) {
    const spans = events.flatMap((event) => {
        const span = spanOf(event);
        return span === undefined ? [] : [span];
    }).sort((left, right) => left[0] - right[0]);
    const merged = [];
    for (const span of spans) {
        const tail = merged[merged.length - 1];
        if (tail !== undefined && span[0] <= tail[1])
            tail[1] = Math.max(tail[1], span[1]);
        else
            merged.push([span[0], span[1]]);
    }
    return merged;
}
export function coveredThrough(turns, events) {
    const spans = spansOf(events);
    if (spans.length === 0 || turns.length === 0)
        return undefined;
    let covered;
    for (const turn of turns) {
        const at = Date.parse(turn.at);
        if (!Number.isFinite(at))
            break;
        if (!spans.some(([from, to]) => at >= from && at <= to))
            break;
        covered = {
            to: turn.at,
            turns: (covered?.turns ?? 0) + (turn.role === 'user' ? 1 : 0),
        };
    }
    return covered;
}
