import { refList, remindList, commitmentList } from './refs.js';
import { parseLearnIntent } from './learn_intent.js';
import { parseCallIntent } from './call_intent.js';
import { parseTriageIntent } from './triage_intent.js';
import { normalizeOutputAliases } from './output_aliases.js';
import { parseLookupIntent } from './contract_lookup.js';
import { parseSearchIntent } from './contract_search.js';
import { parseIslandRaw, parseWorldGoRaw } from './contract_world.js';
import { LIFE_PATCH_LIMIT, parseLifePatches } from './contract_life.js';
import { parsePlanOps } from './contract_plan.js';
export const LIMITS = {
    maxExperience: 3,
    maxQueryChars: 400,
    maxWhyChars: 160,
    maxMarkChars: 60,
    maxRemind: 3,
    maxCommitment: 3,
    maxUsed: 4,
};
function asString(value, max) {
    if (typeof value !== 'string')
        return undefined;
    const trimmed = value.trim();
    if (trimmed === '')
        return undefined;
    return trimmed.length > max ? trimmed.slice(0, max) : trimmed;
}
function asText(value) {
    if (typeof value !== 'string')
        return undefined;
    const trimmed = value.trim();
    return trimmed === '' ? undefined : trimmed;
}
function asRecord(value) {
    return typeof value === 'object' && value !== null ? value : {};
}
export function validateOutput(raw, nowMs = Date.now()) {
    const root = asRecord(normalizeOutputAliases(raw));
    const actionRaw = root['action'];
    const action = actionRaw === 'silent' || actionRaw === 'speak' || actionRaw === 'lookup' || actionRaw === 'search' || actionRaw === 'call' ? actionRaw : undefined;
    if (action === undefined)
        return { ok: false, error: 'action-must-be-silent-speak-lookup-search-or-call' };
    const messagesRaw = root['messages'];
    const messages = [];
    if (Array.isArray(messagesRaw)) {
        for (const item of messagesRaw) {
            const text = asText(item);
            if (text !== undefined)
                messages.push(text);
        }
    }
    if (action === 'speak' && messages.length === 0) {
        return { ok: false, error: 'speak-requires-message' };
    }
    const lookup = action === 'lookup' ? parseLookupIntent(root, LIMITS.maxQueryChars) : undefined;
    const search = action === 'search' ? parseSearchIntent(root['search'], 120) : undefined;
    if (action === 'search' && search === undefined)
        return { ok: false, error: 'search-requires-query' };
    const parsed = action === 'call' ? parseCallIntent(root['call']) : undefined;
    if (parsed !== undefined && !parsed.ok)
        return { ok: false, error: parsed.error };
    const call = parsed?.ok ? parsed.intent : undefined;
    const experienceOf = (raw) => {
        const record = asRecord(raw);
        const key = asString(record['key'], 32);
        const value = asString(record['value'], 200);
        if (key === undefined || value === undefined)
            return undefined;
        const confidenceRaw = record['confidence'];
        const confidence = typeof confidenceRaw === 'number' && Number.isFinite(confidenceRaw)
            ? Math.min(1, Math.max(0, confidenceRaw))
            : 0.5;
        return { key, value, confidence };
    };
    const experienceRaw = root['experience'];
    const experience = (() => {
        if (Array.isArray(experienceRaw)) {
            const many = experienceRaw
                .slice(0, LIMITS.maxExperience)
                .map((item) => experienceOf(item))
                .filter((item) => item !== undefined);
            return many.length === 0 ? undefined : many;
        }
        return experienceOf(experienceRaw);
    })();
    const mindRecord = asRecord(root['mind']);
    const mindKindRaw = mindRecord['kind'];
    const mindKind = mindKindRaw === 'thread' || mindKindRaw === 'stance' || mindKindRaw === 'imagine'
        ? mindKindRaw
        : 'thought';
    const mindText = asString(mindRecord['text'], 120);
    const mindWhy = asString(mindRecord['why'], 80);
    const mindSeed = asString(mindRecord['seed'], 80);
    const mindGrounded = typeof mindRecord['grounded'] === 'boolean' ? mindRecord['grounded'] : undefined;
    const mindWeightRaw = mindRecord['weight'];
    const mindWeight = typeof mindWeightRaw === 'number' && Number.isFinite(mindWeightRaw)
        ? Math.max(1, Math.min(5, Math.round(mindWeightRaw)))
        : 3;
    const mind = mindText !== undefined
        ? {
            kind: mindKind,
            text: mindText,
            ...(mindWhy === undefined ? {} : { why: mindWhy }),
            weight: mindWeight,
            ...(mindSeed === undefined ? {} : { seed: mindSeed }),
            ...(mindGrounded === undefined ? {} : { grounded: mindGrounded }),
        }
        : undefined;
    const sourceRaw = asString(root['source'], 120);
    const source = sourceRaw !== undefined && /^(?:todo|event|thought|thread|stance|imagine|learn):\S+$/u.test(sourceRaw)
        ? sourceRaw
        : undefined;
    const identityRecord = asRecord(root['identity']);
    const claim = asString(identityRecord['claim'], 64);
    const evidence = asString(identityRecord['evidence'], 200);
    const identityConfRaw = identityRecord['confidence'];
    const identityConfidence = typeof identityConfRaw === 'number' && Number.isFinite(identityConfRaw)
        ? Math.min(1, Math.max(0, identityConfRaw))
        : 0;
    const identity = claim !== undefined && evidence !== undefined && identityConfidence > 0
        ? { claim, evidence, confidence: identityConfidence }
        : undefined;
    const why = asString(root['why'], LIMITS.maxWhyChars);
    const learn = parseLearnIntent(root['learn']);
    const triage = parseTriageIntent(root['triage'], nowMs);
    const life = parseLifePatches(root['life'], LIFE_PATCH_LIMIT);
    const plan = parsePlanOps(root['plan']);
    const world = parseWorldGoRaw(root['world']);
    const island = parseIslandRaw(root['island']);
    const settle = refList(root['settle']);
    const confirm = refList(root['confirm']);
    const ask = refList(root['ask']);
    const remind = remindList(root['remind'], nowMs, LIMITS.maxRemind);
    const commitment = commitmentList(root['commitment'], LIMITS.maxCommitment);
    const recordRaw = asRecord(root['record']);
    const recordTitle = asString(recordRaw['title'], 120);
    const recordWhat = asString(recordRaw['what'], 240);
    const recordEntitiesRaw = recordRaw['entities'];
    const recordEntities = Array.isArray(recordEntitiesRaw)
        ? recordEntitiesRaw
            .map((item) => asString(item, 24))
            .filter((item) => item !== undefined)
            .slice(0, 8)
        : undefined;
    const recordStance = asString(recordRaw['stance'], 80);
    const recordWeightRaw = recordRaw['weight'];
    const recordWeight = typeof recordWeightRaw === 'number' && Number.isFinite(recordWeightRaw)
        ? Math.max(1, Math.min(5, Math.round(recordWeightRaw)))
        : undefined;
    const record = recordTitle === undefined
        ? undefined
        : {
            title: recordTitle,
            ...(recordWhat === undefined ? {} : { what: recordWhat }),
            ...(recordEntities === undefined || recordEntities.length === 0 ? {} : { entities: recordEntities }),
            ...(recordStance === undefined ? {} : { stance: recordStance }),
            ...(recordWeight === undefined ? {} : { weight: recordWeight }),
        };
    const mark = asString(root['mark'], LIMITS.maxMarkChars);
    const usedRaw = root['used'];
    const used = Array.isArray(usedRaw)
        ? usedRaw
            .map((item) => asString(item, 16))
            .filter((item) => item !== undefined)
            .slice(0, LIMITS.maxUsed)
        : undefined;
    const output = { action, messages };
    if (why !== undefined)
        output.why = why;
    if (mark !== undefined)
        output.mark = mark;
    if (lookup !== undefined)
        output.lookup = lookup;
    if (search !== undefined)
        output.search = search;
    if (learn !== undefined)
        output.learn = learn;
    if (record !== undefined)
        output.record = record;
    if (triage !== undefined)
        output.triage = triage;
    if (life !== undefined)
        output.life = life;
    if (plan !== undefined)
        output.plan = plan;
    if (world !== undefined)
        output.world = world;
    if (island !== undefined)
        output.island = island;
    if (call !== undefined)
        output.call = call;
    if (experience !== undefined)
        output.experience = experience;
    if (mind !== undefined)
        output.mind = mind;
    if (source !== undefined)
        output.source = source;
    if (identity !== undefined)
        output.identity = identity;
    if (settle !== undefined)
        output.settle = settle;
    if (confirm !== undefined)
        output.confirm = confirm;
    if (ask !== undefined)
        output.ask = ask;
    if (remind !== undefined)
        output.remind = remind;
    if (commitment !== undefined)
        output.commitment = commitment;
    if (used !== undefined)
        output.used = used;
    return { ok: true, output };
}
