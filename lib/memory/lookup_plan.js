import { perWordLookupLimit } from '../core/evidence_limits.js';
import { parseTimeIntent, wantsRecordByTime, wantsTalkByTime } from './time_intent.js';
import { planNeedles, planQuery } from './query_plan.js';
import { summaryQuery } from './summary_index.js';
import { LOOKUP_KINDS } from './lookup_hit.js';
export const MAX_LOOKUP_QUERIES = 6;
function searchWords(query, text) {
    const trimmed = query.trim();
    if (trimmed === '')
        return '';
    const flat = (value) => value.replace(/[\s\p{P}\p{S}]/gu, '');
    if (flat(trimmed) !== flat(text.trim()))
        return trimmed;
    return planNeedles(planQuery(trimmed)).join(' ').trim();
}
function boundUntilOf(wanted, turnAt) {
    if (turnAt === undefined)
        return wanted;
    const at = Date.parse(turnAt);
    if (Number.isNaN(at))
        return wanted;
    const bound = new Date(at - 1).toISOString();
    if (wanted === undefined || wanted === '')
        return bound;
    return wanted < bound ? wanted : bound;
}
function allKinds() {
    return LOOKUP_KINDS.filter((kind) => kind !== 'capability');
}
function scopeKinds(scope) {
    if (scope === undefined || scope === 'all')
        return allKinds();
    return [scope];
}
function timelineOf(rawQuery, scope, now) {
    if (scope !== undefined && scope !== 'all')
        return false;
    const parsedTime = parseTimeIntent(rawQuery, now);
    return ((parsedTime !== undefined && (wantsTalkByTime(rawQuery) || summaryQuery(rawQuery) === ''))
        || (parsedTime?.date !== undefined &&
            !wantsRecordByTime(rawQuery) &&
            summaryQuery(rawQuery) !== '' &&
            !/(?:下雨|下雪|天气|台风|降温|升温|在哪|哪里|位置|在哪儿)/u.test(rawQuery))
        || (parsedTime === undefined && wantsTalkByTime(rawQuery) && /上次|上回|之前|以前|那次|那天|最近/u.test(rawQuery)));
}
export function planLookupQueries(input) {
    const specs = input.queries.filter((spec) => spec.query.trim() !== '');
    const limit = perWordLookupLimit(input.lookupMax, specs.length);
    const slots = specs.map((spec) => {
        const rawQuery = spec.query.trim();
        const plainQuery = searchWords(rawQuery, input.text ?? '');
        const parsedTime = parseTimeIntent(rawQuery, input.now);
        const timeline = timelineOf(rawQuery, spec.scope, input.now);
        const query = timeline ? summaryQuery(plainQuery) : plainQuery;
        const wantedSince = input.since?.trim() || parsedTime?.since ||
            (timeline && parsedTime === undefined ? new Date(input.now - 30 * 24 * 60 * 60 * 1000).toISOString() : undefined);
        const until = boundUntilOf(input.until?.trim() || parsedTime?.until, input.before);
        const label = plainQuery !== ''
            ? plainQuery
            : timeline ? '这一段' : input.order === 'oldest' ? '最早的事' : '最近的事';
        return {
            slot: 'query',
            query,
            kinds: timeline ? ['summary'] : scopeKinds(spec.scope),
            limit,
            required: true,
            label,
            ...(input.order === undefined ? {} : { order: input.order }),
            ...(wantedSince === undefined ? {} : { since: wantedSince }),
            ...(until === undefined ? {} : { until }),
            ...(spec.scope === 'file' && input.onFiles !== undefined ? { onFiles: input.onFiles } : {}),
        };
    });
    return { text: (input.text ?? '').trim(), dated: false, wrote: false, slots };
}
