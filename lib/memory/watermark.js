import { LEDGER_KEYS } from './db/ledger.js';
import { OWNER_SCOPE } from '../core/scope.js';
import { localStamp } from '../core/time.js';
const SEGMENT_CAP = 200;
const HOLE_CAP = 200;
function parseAt(value) {
    if (value === undefined || value === '')
        return undefined;
    const at = Date.parse(value);
    return Number.isFinite(at) ? at : undefined;
}
function spanOf(event) {
    const from = parseAt(event.from ?? event.at);
    const to = parseAt(event.to ?? event.at);
    if (from === undefined || to === undefined)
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
function inside(spans, at) {
    return spans.some(([from, to]) => at >= from && at <= to);
}
function normalizedRange(range) {
    const from = parseAt(range.from);
    const to = parseAt(range.to);
    if (from === undefined || to === undefined || from > to)
        return undefined;
    return { from: range.from, to: range.to };
}
function mergeRanges(ranges) {
    const valid = ranges.flatMap((range) => {
        const normalized = normalizedRange(range);
        return normalized === undefined ? [] : [normalized];
    }).sort((left, right) => Date.parse(left.from) - Date.parse(right.from));
    const merged = [];
    for (const range of valid) {
        const tail = merged[merged.length - 1];
        if (tail !== undefined && Date.parse(range.from) <= Date.parse(tail.to)) {
            if (Date.parse(range.to) > Date.parse(tail.to))
                tail.to = range.to;
        }
        else {
            merged.push({ ...range });
        }
    }
    return merged.slice(-HOLE_CAP);
}
function subtractRange(range, from, to) {
    const start = Date.parse(range.from);
    const end = Date.parse(range.to);
    const cutFrom = Date.parse(from);
    const cutTo = Date.parse(to);
    if (!Number.isFinite(start) || !Number.isFinite(end) || !Number.isFinite(cutFrom) || !Number.isFinite(cutTo)) {
        return [range];
    }
    if (cutTo < start || cutFrom > end)
        return [range];
    if (cutFrom <= start && cutTo >= end)
        return [];
    if (cutFrom <= start)
        return [{ from: new Date(cutTo).toISOString(), to: range.to }];
    if (cutTo >= end)
        return [{ from: range.from, to: new Date(cutFrom).toISOString() }];
    return [
        { from: range.from, to: new Date(cutFrom).toISOString() },
        { from: new Date(cutTo).toISOString(), to: range.to },
    ];
}
function trimHoles(holes, from, to) {
    return mergeRanges(holes.flatMap((hole) => subtractRange(hole, from, to)));
}
function normalize(raw) {
    const empty = { version: 1, lastAt: '', segments: [], holes: [], holesAudited: false };
    if (typeof raw !== 'object' || raw === null)
        return empty;
    const record = raw;
    const lastAt = typeof record['lastAt'] === 'string' ? record['lastAt'] : '';
    const source = record['segments'];
    const segments = [];
    if (Array.isArray(source)) {
        for (const item of source) {
            if (typeof item !== 'object' || item === null)
                continue;
            const row = item;
            const from = typeof row['from'] === 'string' ? row['from'] : '';
            const to = typeof row['to'] === 'string' ? row['to'] : '';
            if (from === '' || to === '')
                continue;
            const status = row['status'];
            if (status !== 'done' && status !== 'nothing' && status !== 'failed' && status !== 'skipped')
                continue;
            segments.push({
                from,
                to,
                status,
                events: typeof row['events'] === 'number' && Number.isFinite(row['events']) ? row['events'] : 0,
                at: typeof row['at'] === 'string' ? row['at'] : '',
                ...(typeof row['reason'] === 'string' && row['reason'] !== '' ? { reason: row['reason'] } : {}),
            });
        }
    }
    const holes = [];
    const holeSource = record['holes'];
    if (Array.isArray(holeSource)) {
        for (const item of holeSource) {
            if (typeof item !== 'object' || item === null)
                continue;
            const row = item;
            const from = typeof row['from'] === 'string' ? row['from'] : '';
            const to = typeof row['to'] === 'string' ? row['to'] : '';
            if (from === '' || to === '')
                continue;
            holes.push({ from, to });
        }
    }
    return {
        version: 1,
        lastAt,
        segments: segments.slice(-SEGMENT_CAP),
        holes: mergeRanges(holes),
        holesAudited: record['holesAudited'] === true,
    };
}
function append(state, segment) {
    return { ...state, segments: [...state.segments, segment].slice(-SEGMENT_CAP) };
}
export function watermarkKeyOf(scope) {
    const clean = scope.trim();
    return clean === '' || clean === OWNER_SCOPE ? LEDGER_KEYS.consolidation : `${LEDGER_KEYS.consolidation}:${clean}`;
}
export function createWatermark(ledger, now = () => new Date(), key = LEDGER_KEYS.consolidation) {
    const read = () => normalize(ledger.read(key));
    const commit = (work) => {
        ledger.update(key, (prev) => work(normalize(prev)));
    };
    return {
        read,
        lastAt() {
            return read().lastAt;
        },
        holes() {
            return read().holes;
        },
        audit(input) {
            const state = read();
            if (state.lastAt === '') {
                if (!state.holesAudited)
                    commit((current) => ({ ...current, holesAudited: true }));
                return;
            }
            const cutoff = parseAt(state.lastAt);
            if (cutoff === undefined)
                return;
            const exempt = state.segments
                .filter((segment) => segment.status === 'nothing')
                .map((segment) => ({ from: segment.from, to: segment.to }));
            const coveredSpans = spansOf([...input.events, ...exempt]);
            const existing = state.holes.flatMap((hole) => {
                const start = parseAt(hole.from);
                const end = parseAt(hole.to);
                if (start === undefined || end === undefined)
                    return [];
                let pieces = [[start, end]];
                for (const [from, to] of coveredSpans) {
                    pieces = pieces.flatMap(([left, right]) => {
                        if (to < left || from > right)
                            return [[left, right]];
                        const out = [];
                        if (from > left)
                            out.push([left, from]);
                        if (to < right)
                            out.push([to, right]);
                        return out;
                    });
                }
                return pieces.map(([from, to]) => ({ from: new Date(from).toISOString(), to: new Date(to).toISOString() }));
            });
            const computed = [];
            let start;
            let end;
            let hasUser = false;
            for (const entry of input.entries) {
                const at = parseAt(entry.at);
                if (at === undefined || at > cutoff)
                    continue;
                if (!inside(coveredSpans, at)) {
                    if (start === undefined) {
                        start = entry.at;
                        hasUser = false;
                    }
                    end = entry.at;
                    if (entry.role === 'user')
                        hasUser = true;
                }
                else if (start !== undefined) {
                    if (hasUser)
                        computed.push({ from: start, to: end ?? start });
                    start = undefined;
                    end = undefined;
                    hasUser = false;
                }
            }
            if (start !== undefined && hasUser)
                computed.push({ from: start, to: end ?? start });
            const holes = mergeRanges([...existing, ...computed]);
            const changed = !state.holesAudited ||
                holes.length !== state.holes.length ||
                holes.some((hole, index) => hole.from !== state.holes[index]?.from || hole.to !== state.holes[index]?.to);
            if (changed) {
                commit((current) => ({ ...current, holes, holesAudited: true }));
            }
        },
        done(input) {
            const segment = {
                from: input.from,
                to: input.to,
                status: input.events > 0 ? 'done' : 'nothing',
                events: input.events,
                at: now().toISOString(),
            };
            commit((state) => append({
                ...state,
                holes: mergeRanges([
                    ...trimHoles(state.holes, input.from, input.to),
                    ...(input.uncovered ?? []),
                ]),
                lastAt: input.to > state.lastAt ? input.to : state.lastAt,
            }, segment));
        },
        failed(input) {
            commit((state) => append(state, {
                from: input.from,
                to: input.to,
                status: 'failed',
                events: 0,
                at: now().toISOString(),
                reason: input.reason === '' ? 'unknown' : input.reason,
            }));
        },
        skip(input) {
            commit((state) => append({
                ...state,
                holes: mergeRanges([...state.holes, { from: input.from, to: input.to }]),
                lastAt: input.to > state.lastAt ? input.to : state.lastAt,
            }, {
                from: input.from,
                to: input.to,
                status: 'skipped',
                events: 0,
                at: now().toISOString(),
                reason: input.reason === '' ? 'unknown' : input.reason,
            }));
        },
        skipped() {
            return read().segments
                .filter((segment) => segment.status === 'skipped')
                .map((segment) => ({ from: segment.from, to: segment.to, at: segment.at }));
        },
        retrySkipped() {
            const count = read().segments.filter((segment) => segment.status === 'skipped').length;
            if (count === 0)
                return 0;
            commit((state) => ({
                ...state,
                segments: state.segments.filter((segment) => segment.status !== 'skipped'),
            }));
            return count;
        },
        problems() {
            const problems = [...ledger.problems()];
            const state = read();
            const blocking = state.segments.filter((segment) => segment.status === 'failed' && segment.to > state.lastAt);
            if (blocking.length > 0) {
                const last = blocking[blocking.length - 1];
                const reason = last?.reason ?? 'unknown';
                const minutes = last === undefined ? 0 : Math.round((now().getTime() - Date.parse(last.at)) / 60_000);
                problems.push(`整理失败 ${blocking.length} 次，正在重试，水位停在 ${state.lastAt === '' ? '（空）' : localStamp(state.lastAt)}；` +
                    `最近一次 ${Number.isFinite(minutes) ? `${minutes} 分钟前` : '时间未知'}：${reason}`);
            }
            const skipped = state.segments.filter((segment) => segment.status === 'skipped');
            if (skipped.length > 0) {
                const last = skipped[skipped.length - 1];
                problems.push(`已跳过 ${skipped.length} 段（最近 ${last === undefined ? '?' : localStamp(last.from)} 至 ${last === undefined ? '?' : localStamp(last.to)}）：${last?.reason ?? 'unknown'}；` +
                    '缺口保留着，明天会自动再试一次；想现在补，在「调试」页点「立即补账」');
            }
            const activeHoles = state.holes.filter((hole) => !skipped.some((segment) => segment.from === hole.from && segment.to === hole.to));
            if (activeHoles.length > 0) {
                const first = activeHoles[0];
                problems.push(`覆盖缺口 ${activeHoles.length} 段，最早 ${first === undefined ? '?' : localStamp(first.from)} 至 ${first === undefined ? '?' : localStamp(first.to)}；` +
                    '整理器会先补这些段（每拍一条线），补完前不会把缺口当成已整理');
            }
            return problems;
        },
    };
}
