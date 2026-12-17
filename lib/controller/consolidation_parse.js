import { ENTITY_TERMS, canonicalEntity } from '../memory/events.js';
import { normalizeScore } from '../memory/disposition.js';
import { parseFactExpr } from '../memory/fact_expr.js';
import { DRAFT_IMPRESSION_KINDS } from '../memory/people_belief.js';
import { normalizeRelationScore } from '../memory/people.js';
import { SELF_FACT_KEYS } from '../memory/fact_labels.js';
import { at, rootOf } from './consolidation_json.js';
export function fillEntities(raw, text) {
    const out = [];
    for (const item of raw) {
        const canonical = canonicalEntity(item);
        if (canonical !== '' && !out.includes(canonical))
            out.push(canonical);
    }
    if (out.length > 0)
        return out;
    for (const term of ENTITY_TERMS) {
        if (text.includes(term)) {
            const canonical = canonicalEntity(term);
            if (!out.includes(canonical))
                out.push(canonical);
        }
    }
    return out;
}
export function extractTerms(text) {
    const root = rootOf(text);
    if (root === undefined)
        return [];
    const raw = at(root, ['people', 'addressing', 'terms']) ?? root['terms'];
    return extractTermItems(raw);
}
export function extractSelfTerms(text) {
    const root = rootOf(text);
    if (root === undefined)
        return [];
    const raw = at(root, ['people', 'addressing', 'selfTerms']);
    return extractTermItems(raw).map(({ text: term, why }) => ({ text: term, why }));
}
function extractTermItems(raw) {
    if (!Array.isArray(raw))
        return [];
    const out = [];
    for (const item of raw) {
        if (typeof item !== 'object' || item === null)
            continue;
        const row = item;
        const term = typeof row['text'] === 'string' ? row['text'].trim() : '';
        if (term.length < 2 || term.length > 4)
            continue;
        const why = typeof row['why'] === 'string' ? row['why'].trim().slice(0, 40) : '';
        if (why === '')
            continue;
        if (out.some((entry) => entry.text === term))
            continue;
        const replaces = typeof row['replaces'] === 'string' ? row['replaces'].trim().slice(0, 4) : '';
        out.push({ text: term, why, ...(replaces === '' ? {} : { replaces }) });
        if (out.length >= 3)
            break;
    }
    return out;
}
export function extractDisposition(text) {
    const root = rootOf(text);
    if (root === undefined)
        return undefined;
    return normalizeScore(at(root, ['self', 'disposition']) ?? root['disposition']);
}
export function extractObserve(text) {
    const root = rootOf(text);
    if (root === undefined)
        return undefined;
    const raw = at(root, ['growth', 'observe']) ?? at(root, ['growth', 'drift']) ?? root['drift'];
    if (typeof raw !== 'object' || raw === null)
        return undefined;
    const row = raw;
    const add = typeof row['text'] === 'string' ? row['text'].trim() : '';
    const why = typeof row['why'] === 'string' ? row['why'].trim().slice(0, 60) : '';
    if (add === '' || add.length > 24 || why === '')
        return undefined;
    return { text: add, why };
}
export function extractRelation(text) {
    const root = rootOf(text);
    if (root === undefined)
        return undefined;
    return normalizeRelationScore(at(root, ['people', 'relation']) ?? root['relation']);
}
export function extractImpressions(text) {
    const root = rootOf(text);
    if (root === undefined)
        return undefined;
    const raw = at(root, ['people', 'impressions']) ?? root['impressions'];
    if (!Array.isArray(raw))
        return undefined;
    const out = [];
    for (const item of raw) {
        if (typeof item !== 'object' || item === null)
            continue;
        const row = item;
        const kind = DRAFT_IMPRESSION_KINDS.includes(row['kind'])
            ? row['kind']
            : undefined;
        const body = typeof row['text'] === 'string' ? row['text'].trim() : '';
        const why = typeof row['why'] === 'string' ? row['why'].trim() : '';
        if (kind === undefined || body === '' || why === '')
            continue;
        const weightRaw = row['weight'];
        const weight = typeof weightRaw === 'number' && Number.isFinite(weightRaw) ? Math.max(1, Math.min(5, Math.round(weightRaw))) : 3;
        const quote = typeof row['quote'] === 'string' ? row['quote'].trim() : '';
        const action = typeof row['action'] === 'string' ? row['action'].trim() : '';
        const done = typeof row['done'] === 'string' ? row['done'].trim() : '';
        if (kind === 'pending' && (quote === '' || action === '' || done === ''))
            continue;
        const replaces = typeof row['replaces'] === 'string' ? row['replaces'].trim().slice(0, 60) : '';
        out.push({
            kind,
            text: body.slice(0, 60),
            why: why.slice(0, 40),
            weight,
            ...(replaces === '' ? {} : { replaces }),
            ...(quote === '' ? {} : { quote: quote.slice(0, 80) }),
            ...(kind !== 'pending' || action === '' ? {} : { action: action.slice(0, 60) }),
            ...(kind !== 'pending' || done === '' ? {} : { done: done.slice(0, 60) }),
        });
        if (out.length >= 5)
            break;
    }
    return out.length === 0 ? undefined : out;
}
export function extractCommitments(text) {
    const root = rootOf(text);
    if (root === undefined)
        return undefined;
    const raw = at(root, ['people', 'commitments']);
    if (!Array.isArray(raw))
        return undefined;
    const out = [];
    for (const item of raw) {
        if (typeof item !== 'object' || item === null)
            continue;
        const row = item;
        const body = typeof row['text'] === 'string' ? row['text'].trim() : '';
        const why = typeof row['why'] === 'string' ? row['why'].trim() : '';
        const quote = typeof row['quote'] === 'string' ? row['quote'].trim() : '';
        const action = typeof row['action'] === 'string' ? row['action'].trim() : '';
        const done = typeof row['done'] === 'string' ? row['done'].trim() : '';
        if (body === '' || why === '' || quote === '' || action === '' || done === '')
            continue;
        const weightRaw = row['weight'];
        const weight = typeof weightRaw === 'number' && Number.isFinite(weightRaw) ? Math.max(1, Math.min(5, Math.round(weightRaw))) : 3;
        out.push({
            text: body.slice(0, 60),
            why: why.slice(0, 40),
            weight,
            quote: quote.slice(0, 80),
            action: action.slice(0, 60),
            done: done.slice(0, 60),
        });
        if (out.length >= 3)
            break;
    }
    return out.length === 0 ? undefined : out;
}
export function extractFacts(text) {
    const root = rootOf(text);
    if (root === undefined)
        return undefined;
    const raw = root['facts'] ?? at(root, ['people', 'facts']);
    if (!Array.isArray(raw))
        return undefined;
    const out = [];
    for (const item of raw) {
        if (typeof item !== 'object' || item === null)
            continue;
        const row = item;
        const expr = parseFactExpr(row);
        if (expr === undefined)
            continue;
        const why = typeof row['why'] === 'string' ? row['why'].trim() : '';
        if (why === '')
            continue;
        const weightRaw = row['weight'];
        const weight = typeof weightRaw === 'number' && Number.isFinite(weightRaw) ? Math.max(1, Math.min(5, Math.round(weightRaw))) : 3;
        const replaces = typeof row['replaces'] === 'string' ? row['replaces'].trim().slice(0, 60) : '';
        out.push({
            expr,
            why: why.slice(0, 40),
            weight,
            ...(replaces === '' ? {} : { replaces }),
        });
        if (out.length >= 8)
            break;
    }
    return out.length === 0 ? undefined : out;
}
export function extractConfirmed(text, known) {
    return extractRefs(text, ['confirmed'], 'confirmed', known)
        ?? extractRefs(text, ['people', 'confirmed'], 'confirmed', known);
}
function extractRefs(text, path, legacyKey, known) {
    const root = rootOf(text);
    if (root === undefined)
        return undefined;
    const normalize = (raw) => {
        const body = raw.trim();
        if (known === undefined)
            return body;
        const n = /^\d+$/.test(body) ? Number.parseInt(body, 10) : Number.NaN;
        if (!Number.isInteger(n) || n < 1 || n > known.length)
            return body;
        return known[n - 1]?.id.trim() ?? body;
    };
    const raw = at(root, path) ?? root[legacyKey];
    if (!Array.isArray(raw))
        return undefined;
    const out = raw
        .filter((item) => typeof item === 'string' || typeof item === 'number')
        .map((item) => normalize(String(item)).slice(0, 60))
        .filter((item) => item !== '');
    return out.length === 0 ? undefined : out.slice(0, 5);
}
export function extractCloses(text, known) {
    return extractRefs(text, ['people', 'closes'], 'closes', known);
}
export function extractGrowCloses(text, known) {
    return extractRefs(text, ['growth', 'ungrow'], 'ungrow', known);
}
export function extractAdopts(text, known) {
    return extractRefs(text, ['growth', 'adopt'], 'adopt', known);
}
export function extractTermCloses(text, known) {
    return extractRefs(text, ['people', 'addressing', 'unterm'], 'unterm', known);
}
export function extractSelfTermCloses(text, known) {
    return extractRefs(text, ['people', 'addressing', 'selfUnterm'], 'selfUnterm', known);
}
export function extractPrefer(text) {
    const root = rootOf(text);
    if (root === undefined)
        return undefined;
    const raw = at(root, ['people', 'addressing', 'prefer']) ?? root['prefer'];
    const body = typeof raw === 'string' ? raw.trim() : '';
    if (body.length < 2 || body.length > 4)
        return undefined;
    return body;
}
export function extractOwn(text) {
    const root = rootOf(text);
    if (root === undefined)
        return undefined;
    const raw = at(root, ['self', 'own']) ?? root['own'];
    if (typeof raw !== 'object' || raw === null)
        return undefined;
    const row = raw;
    const body = typeof row['text'] === 'string' ? row['text'].trim() : '';
    if (body === '')
        return undefined;
    const why = typeof row['why'] === 'string' ? row['why'].trim() : '';
    return { text: body.slice(0, 40), why: why.slice(0, 60) };
}
export function extractOwnSettled(text) {
    const root = rootOf(text);
    if (root === undefined)
        return false;
    return (at(root, ['self', 'ownSettled']) ?? root['ownSettled']) === true;
}
const SELF_FACT_KEY_SET = new Set(SELF_FACT_KEYS);
export function extractSelfFacts(text) {
    const root = rootOf(text);
    if (root === undefined)
        return undefined;
    const raw = root['self_facts'];
    if (!Array.isArray(raw))
        return undefined;
    const out = [];
    for (const item of raw) {
        if (typeof item !== 'object' || item === null)
            continue;
        const row = item;
        const key = typeof row['key'] === 'string' ? row['key'].trim() : '';
        const value = typeof row['value'] === 'string' ? row['value'].trim() : '';
        const quote = typeof row['quote'] === 'string' ? row['quote'].trim() : '';
        if (!SELF_FACT_KEY_SET.has(key) || value === '' || quote === '')
            continue;
        if (Array.from(value).length > 80)
            continue;
        if (out.some((entry) => entry.key === key && entry.quote === quote))
            continue;
        out.push({ key: key, value, quote });
        if (out.length >= 6)
            break;
    }
    return out;
}
