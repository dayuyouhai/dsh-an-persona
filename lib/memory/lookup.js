import { AUTO_SEARCH_MODE } from '../core/search_mode.js';
import { OWNER_SCOPE, scopeKind } from '../core/scope.js';
import { OWNER_PERSON } from '../core/identity.js';
import { simhash64, nearDuplicateHash, distinctChars } from './simhash.js';
import { roughTokens } from './token_budget.js';
import { fuseRanked } from './fusion.js';
import { clampLimit, LOOKUP_KINDS, } from './lookup_kernel.js';
import { planFtsNeedles, planNeedles, planQuery } from './query_plan.js';
import { renderCapability } from './lookup_capability.js';
import { resolveIdHits } from './lookup_ids.js';
import { renderChat } from './lookup_chat.js';
import { renderEvents } from './lookup_events.js';
import { renderFile } from './lookup_file.js';
import { renderLearn } from './lookup_learn.js';
import { renderMind } from './lookup_mind.js';
import { renderPerson } from './lookup_person.js';
import { renderRecords } from './lookup_records.js';
import { renderSelf } from './lookup_self.js';
import { renderSummary } from './lookup_summary.js';
import { renderThink } from './lookup_think.js';
export { hitsText } from './lookup_kernel.js';
const RENDERERS = {
    chat: renderChat,
    events: renderEvents,
    self: renderSelf,
    person: renderPerson,
    mind: renderMind,
    file: renderFile,
    think: renderThink,
    learn: renderLearn,
    records: renderRecords,
    summary: renderSummary,
    capability: renderCapability,
};
function kindsOf(request) {
    const asked = request.kinds ?? (request.scope === undefined || request.scope === 'all' ? LOOKUP_KINDS : [request.scope]);
    const known = asked.filter((kind) => LOOKUP_KINDS.includes(kind));
    return known.length === 0 ? [...LOOKUP_KINDS] : [...new Set(known)];
}
function fusionKey(hit) {
    if (hit.id !== '')
        return `${hit.kind}:${hit.id}`;
    return `${hit.kind}:${hit.text.replace(/\s+/g, ' ').trim()}`;
}
function kindWeight(_kind) {
    return 1;
}
function fuseKinds(kinds, base, audience) {
    const channels = kinds.map((kind) => ({
        name: kind,
        weight: kindWeight(kind),
        items: RENDERERS[kind]({ ...base, kind })
            .filter((hit) => visible(hit, audience, base.sourceScope, base.personId)),
    }));
    if (channels.length === 1)
        return channels[0]?.items ?? [];
    return fuseRanked(channels, fusionKey, channels.length * base.limit).map((hit) => hit.item);
}
function visible(hit, audience, sourceScope, personId) {
    if (audience === 'owner')
        return true;
    const kind = scopeKind(hit.sourceScope);
    if (audience === 'public')
        return kind === 'public';
    if (kind === 'public')
        return true;
    if (hit.sourceScope === sourceScope)
        return true;
    return personId !== '' && hit.personId !== '' && hit.personId === personId;
}
function clipByBudget(hits, budget) {
    if (budget === undefined || budget <= 0)
        return hits;
    const kept = [];
    let used = 0;
    for (const hit of hits) {
        const cost = roughTokens(hit.text);
        if (kept.length > 0 && used + cost > budget)
            break;
        kept.push(hit);
        used += cost;
    }
    return kept;
}
function mergeInto(prior, hit) {
    const occurrences = new Set([...(prior.occurrences ?? []), ...(hit.occurrences ?? [])]);
    if (prior.id !== '')
        occurrences.add(prior.id);
    if (hit.id !== '')
        occurrences.add(hit.id);
    prior.occurrences = [...occurrences];
    if ((hit.score ?? -Infinity) > (prior.score ?? -Infinity))
        prior.score = hit.score;
    if (hit.at !== '' && (prior.at === '' || hit.at < prior.at))
        prior.at = hit.at;
}
function mergeCanonical(hits) {
    const entries = [];
    const exact = new Map();
    for (const hit of hits) {
        const key = `${hit.kind}:${hit.text.replace(/\s+/g, ' ').trim()}`;
        const same = exact.get(key);
        if (same !== undefined) {
            mergeInto(same.hit, hit);
            continue;
        }
        const hash = simhash64(hit.text);
        const distinct = distinctChars(hit.text);
        const near = entries.find((entry) => hit.kind !== 'chat' &&
            entry.hit.kind === hit.kind &&
            nearDuplicateHash(entry.hash, hash, entry.hit.text.length, hit.text.length, Math.min(entry.distinct, distinct)));
        if (near !== undefined) {
            mergeInto(near.hit, hit);
            exact.set(key, near);
            continue;
        }
        const entry = { hit: { ...hit }, hash, distinct };
        entries.push(entry);
        exact.set(key, entry);
    }
    return entries.map((entry) => entry.hit);
}
export function createLookup(deps) {
    return (request) => {
        const kinds = kindsOf(request);
        const query = (request.query ?? '').trim();
        const limit = clampLimit(request.limit);
        const plan = planQuery(query);
        const oldest = request.order === undefined ? plan.order === 'oldest' : request.order === 'oldest';
        const since = request.since?.trim() || undefined;
        const until = request.until?.trim() || undefined;
        const needles = planNeedles(plan);
        const ftsNeedles = planFtsNeedles(plan);
        const mode = deps.mode?.() ?? AUTO_SEARCH_MODE;
        const vector = request.vector;
        const sourceScope = request.sourceScope ?? OWNER_SCOPE;
        const personId = request.personId ?? OWNER_PERSON;
        const audience = request.audience ?? (scopeKind(sourceScope) === 'owner' ? 'owner' : 'guest');
        const startedAt = Date.now();
        if (request.ids !== undefined && request.ids.length > 0) {
            if (audience !== 'owner')
                return [];
            const resolved = resolveIdHits(request.ids, deps.pointers?.() ?? [], {
                ...(deps.summary === undefined ? {} : { summary: deps.summary }),
                ...(deps.chatById === undefined ? {} : { chatById: deps.chatById }),
            })
                .map((hit) => ({ ...hit, sourceScope, personId }));
            return clipByBudget(resolved, request.tokenBudget).slice(0, limit);
        }
        const base = {
            deps, query, needles, ftsNeedles, limit, oldest, since, until, mode, vector,
            tokenBudget: request.tokenBudget,
            sourceScope,
            personId,
            audience,
            startedAt,
            ...(request.onFiles === undefined ? {} : { onFiles: request.onFiles }),
            ...(request.selfFacts === undefined ? {} : { selfFacts: request.selfFacts }),
            ...(request.lexicalOnly === undefined ? {} : { lexicalOnly: request.lexicalOnly }),
        };
        const all = mergeCanonical(fuseKinds(kinds, base, audience));
        return clipByBudget(all, request.tokenBudget);
    };
}
