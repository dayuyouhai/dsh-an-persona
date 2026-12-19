import { DEFAULT_WHO } from './events.js';
import { normalizeGender } from '../core/gender.js';
import { cancelTerms, closeImpressions, mergeTerm, normalizeTerms, round2, } from './people_belief.js';
import { mergeImpressions } from './people_merge.js';
import { confirmFacts } from './people_facts.js';
export const BASE_FAMILIARITY = 0.2;
const FAMILIARITY_GAIN = 0.03;
const HALF_LIFE_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
export const DEFAULT_RELATION = {
    familiarity: 0,
    closeness: 0.3,
    trust: 0.4,
    tension: 0,
    stage: '陌生',
    why: '',
    at: '',
};
const clamp01 = (value) => (Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0);
export function familiarityOf(card, events, now = Date.now(), personOf = (who) => who) {
    const mine = events.filter((event) => personOf(event.who ?? DEFAULT_WHO) === card.who);
    if (mine.length === 0)
        return 0;
    let sum = 0;
    for (const event of mine) {
        const at = Date.parse(event.at);
        if (Number.isNaN(at)) {
            sum += FAMILIARITY_GAIN;
            continue;
        }
        const ageDays = Math.max(0, (now - at) / DAY_MS);
        sum += FAMILIARITY_GAIN * Math.pow(0.5, ageDays / HALF_LIFE_DAYS);
    }
    return round2(Math.max(BASE_FAMILIARITY, Math.min(0.99, BASE_FAMILIARITY + sum)));
}
export function stageOf(relation, owner = false) {
    if (relation.tension >= 0.6)
        return '僵';
    if (owner) {
        return relation.closeness >= 0.7 && relation.trust >= 0.6 ? '亲近' : '熟';
    }
    if (relation.familiarity < 0.2)
        return '陌生';
    if (relation.familiarity < 0.45)
        return '认识';
    if (relation.closeness >= 0.7 && relation.trust >= 0.6)
        return '亲近';
    return '熟';
}
function deriveRelation(card, events, now = Date.now(), personOf = (who) => who) {
    const familiarity = familiarityOf(card, events, now, personOf);
    const next = { ...card.relation, familiarity };
    next.stage = stageOf(next, card.owner);
    return next;
}
export function nextRelation(current, score, owner = false, ownerCloseness) {
    const drift = (value, target, up, down, base) => {
        const alpha = target > value ? up : down;
        const ema = value + (target - value) * alpha;
        const decayed = ema + (base - ema) * 0.05;
        const delta = Math.max(-0.08, Math.min(0.08, decayed - value));
        return round2(clamp01(value + delta));
    };
    let closeness = drift(current.closeness, score.closeness, 0.15, 0.3, DEFAULT_RELATION.closeness);
    if (owner) {
        closeness = Math.max(current.closeness, closeness);
    }
    else if (typeof ownerCloseness === 'number' && Number.isFinite(ownerCloseness)) {
        const cap = Math.max(0, round2(ownerCloseness - 0.01));
        closeness = Math.min(Math.max(current.closeness, closeness), cap);
    }
    const next = {
        ...current,
        closeness,
        trust: drift(current.trust, score.trust, 0.15, 0.3, DEFAULT_RELATION.trust),
        tension: drift(current.tension, score.tension, 0.35, 0.1, DEFAULT_RELATION.tension),
        why: score.why.slice(0, 200),
        at: new Date().toISOString(),
    };
    next.stage = stageOf(next, owner);
    return next;
}
export function normalizeRelationScore(input) {
    if (typeof input !== 'object' || input === null)
        return undefined;
    const row = input;
    const why = typeof row['why'] === 'string' ? row['why'].trim() : '';
    if (why === '')
        return undefined;
    const read = (key) => {
        const value = row[key];
        if (typeof value !== 'number' || !Number.isFinite(value))
            return undefined;
        return round2(clamp01(value));
    };
    const closeness = read('closeness');
    const trust = read('trust');
    const tension = read('tension');
    if (closeness === undefined || trust === undefined || tension === undefined)
        return undefined;
    return { closeness, trust, tension, why };
}
export function applyConsolidation(card, input) {
    let next = card;
    let changed = false;
    const notes = [];
    const basedOn = input.basedOn ?? [];
    if (input.relation !== undefined) {
        next = { ...next, relation: nextRelation(next.relation, input.relation, next.owner, input.ownerCloseness) };
        changed = true;
        notes.push(`relation:${next.relation.stage}`);
    }
    if (input.impressions !== undefined && input.impressions.length > 0) {
        const merged = mergeImpressions(next.impressions, input.impressions, basedOn);
        notes.push(...merged.notes);
        next = { ...next, impressions: merged.list };
        changed = true;
    }
    if (input.closes !== undefined && input.closes.length > 0) {
        const closed = closeImpressions(next.impressions, input.closes);
        if (closed !== next.impressions) {
            next = { ...next, impressions: closed };
            changed = true;
            notes.push(`closed:${input.closes.length}`);
        }
    }
    if (input.confirmed !== undefined && input.confirmed.length > 0) {
        const confirmed = confirmFacts(next.impressions, input.confirmed);
        if (confirmed !== next.impressions) {
            next = { ...next, impressions: confirmed };
            changed = true;
            notes.push(`facts:confirmed:${input.confirmed.length}`);
        }
    }
    if (input.terms !== undefined && input.terms.length > 0) {
        const before = next.terms.length;
        const merged = input.terms.reduce((list, item) => mergeTerm(list, item, basedOn, undefined, 'owner'), next.terms);
        if (merged.length !== before)
            notes.push(`terms:+${merged.length - before}`);
        next = { ...next, terms: merged };
        changed = true;
    }
    if (input.selfTerms !== undefined && input.selfTerms.length > 0) {
        const before = next.selfTerms.length;
        const merged = input.selfTerms.reduce((list, item) => mergeTerm(list, item, basedOn, undefined, 'self'), next.selfTerms);
        if (merged.length !== before)
            notes.push(`selfTerms:+${merged.length - before}`);
        next = { ...next, selfTerms: merged };
        changed = true;
    }
    if (input.selfRefs !== undefined && input.selfRefs.length > 0) {
        const before = next.selfRefs.length, merged = input.selfRefs.reduce((list, item) => mergeTerm(list, item, basedOn, undefined, 'selfref'), next.selfRefs);
        if (merged.length !== before)
            notes.push(`selfRefs:+${merged.length - before}`);
        next = { ...next, selfRefs: merged };
        changed = true;
    }
    if (input.dropTerms !== undefined && input.dropTerms.length > 0) {
        const dropped = cancelTerms(next.terms, input.dropTerms);
        if (dropped.hits > 0) {
            next = { ...next, terms: dropped.list };
            changed = true;
            notes.push(`terms:-${dropped.hits}`);
        }
    }
    if (input.dropSelfTerms !== undefined && input.dropSelfTerms.length > 0) {
        const dropped = cancelTerms(next.selfTerms, input.dropSelfTerms);
        if (dropped.hits > 0) {
            next = { ...next, selfTerms: dropped.list };
            changed = true;
            notes.push(`selfTerms:-${dropped.hits}`);
        }
    }
    if (input.dropSelfRefs !== undefined && input.dropSelfRefs.length > 0) {
        const dropped = cancelTerms(next.selfRefs, input.dropSelfRefs);
        if (dropped.hits > 0) {
            next = { ...next, selfRefs: dropped.list };
            changed = true;
            notes.push(`selfRefs:-${dropped.hits}`);
        }
    }
    return { card: next, changed, notes };
}
export function createCard(base) {
    const relation = { ...DEFAULT_RELATION, ...(base.relation ?? {}) };
    relation.familiarity = clamp01(relation.familiarity);
    relation.closeness = clamp01(relation.closeness);
    relation.trust = clamp01(relation.trust);
    relation.tension = clamp01(relation.tension);
    return {
        who: base.who,
        owner: base.owner ?? false,
        name: base.name.trim(),
        role: base.role.trim(),
        gender: normalizeGender(base.gender),
        relation,
        impressions: base.impressions ?? [],
        terms: normalizeTerms(base.terms, 'owner'),
        selfTerms: normalizeTerms(base.selfTerms, 'self'), selfRefs: normalizeTerms(base.selfRefs, 'selfref'),
        firstSeen: '',
        lastAt: '',
        eventCount: 0,
        topics: [],
        arc: [],
    };
}
function pickArc(ordered, arcSize) {
    const picked = [];
    const seen = new Set();
    const titles = new Set();
    for (let index = ordered.length - 1; index >= 0 && picked.length < arcSize; index -= 1) {
        const event = ordered[index];
        if (event === undefined)
            continue;
        const title = typeof event.title === 'string' ? event.title.trim() : '';
        if (title !== '' && titles.has(title))
            continue;
        const entities = Array.isArray(event.entities)
            ? event.entities.filter((entity) => typeof entity === 'string' && entity !== '')
            : [];
        let shared = 0;
        for (const entity of entities)
            if (seen.has(entity))
                shared += 1;
        if (shared >= 2)
            continue;
        picked.push(event);
        if (title !== '')
            titles.add(title);
        for (const entity of entities)
            seen.add(entity);
    }
    return picked.reverse().map((event) => event.title);
}
export function buildCard(base, events, now = Date.now(), arcSize = 5, personOf = (who) => who) {
    const mine = events.filter((event) => personOf(event.who ?? DEFAULT_WHO) === base.who);
    const ordered = [...mine].sort((left, right) => left.at.localeCompare(right.at));
    const counts = new Map();
    for (const event of ordered) {
        for (const term of event.entities) {
            const entry = counts.get(term);
            if (entry === undefined)
                counts.set(term, { count: 1, last: event.at });
            else {
                entry.count += 1;
                entry.last = event.at;
            }
        }
    }
    const topics = [...counts.entries()]
        .map(([term, entry]) => ({ term, count: entry.count, last: entry.last }))
        .sort((left, right) => right.count - left.count || right.last.localeCompare(left.last))
        .map((item) => ({ term: item.term, count: item.count }));
    const relation = deriveRelation(base, events, now, personOf);
    const titleOf = new Map(mine.flatMap((event) => (typeof event.id === 'string' && event.id !== '' ? [[event.id, event.title]] : [])));
    const impressions = base.impressions.map((item) => {
        const evidence = item.basedOn.flatMap((id) => {
            const title = titleOf.get(id);
            return title === undefined ? [] : [title];
        });
        return evidence.length === 0 ? item : { ...item, evidence };
    });
    return {
        ...base,
        impressions,
        relation,
        firstSeen: ordered[0]?.at ?? '',
        lastAt: ordered[ordered.length - 1]?.at ?? '',
        eventCount: ordered.length,
        topics,
        arc: pickArc(ordered, arcSize),
    };
}
export function sortCards(cards) {
    return [...cards].sort((left, right) => {
        if (left.owner !== right.owner)
            return left.owner ? -1 : 1;
        return right.relation.familiarity - left.relation.familiarity || right.lastAt.localeCompare(left.lastAt);
    });
}
export function mergeOwnerPatch(card, patch) {
    if (typeof patch !== 'object' || patch === null || Array.isArray(patch))
        return undefined;
    const raw = patch;
    let next = card;
    if (typeof raw['name'] === 'string')
        next = { ...next, name: raw['name'].trim().slice(0, 24) };
    if (typeof raw['role'] === 'string')
        next = { ...next, role: raw['role'].trim().slice(0, 24) };
    if (raw['gender'] === 'male' || raw['gender'] === 'female' || raw['gender'] === 'none') {
        next = { ...next, gender: raw['gender'] };
    }
    if (next.name === card.name && next.role === card.role && next.gender === card.gender)
        return undefined;
    return next;
}
