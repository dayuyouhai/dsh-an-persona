const EMPTY_SOUND = /^[嗯啊哦呀哈啦吧呢哇欸嘿诶]+$/u;
const FOLLOW_UP = /^(那|这|它|他|她|为什么|怎么|还有|继续|不对|不是|然后|所以)/u;
export function routeObject(index, options) {
    const text = normalize(options.text);
    if (text.length < 2 || EMPTY_SOUND.test(text))
        return ask('empty_or_sound');
    const date = index.dateSet(text, options.now);
    if (date.size > 0)
        return decideSet(index, date, 'date_route', text);
    const alias = index.aliasSet(text);
    const anchor = index.anchorSet(text);
    const union = new Set([...alias, ...anchor]);
    if (union.size === 0) {
        const prev = prevRescue(index, text, options.prevUserText);
        if (prev !== undefined)
            return single(index, prev, 'prev_rescue', text, true);
        return ask('no_evidence');
    }
    if (union.size === 1) {
        const objectId = [...union][0];
        if (objectId === undefined)
            return ask('empty');
        if (!hasDirectEvidence(index, objectId, text, anchor.has(objectId) ? 'anchor' : 'alias')) {
            return ask('weak_alias');
        }
        return single(index, objectId, anchor.has(objectId) ? 'anchor' : 'alias', text, true);
    }
    return decideSet(index, union, 'multi', text);
}
function decideSet(index, ids, reason, text) {
    const ordered = index.orderCandidates(ids);
    if (ordered.length === 0)
        return ask('empty');
    if (ordered.length === 1) {
        const objectId = ordered[0];
        if (objectId === undefined)
            return ask('empty');
        if (!hasDirectEvidence(index, objectId, text, reason))
            return ask('weak_alias');
        return single(index, objectId, reason, text, true);
    }
    const candidates = ordered
        .map((objectId) => index.candidateOf(objectId, reason, text))
        .filter((candidate) => candidate !== undefined && candidate.quote !== '');
    const only = candidates[0];
    if (candidates.length === 1 && only !== undefined)
        return single(index, only.object_id, reason, text, true);
    if (candidates.length <= 5) {
        return finish({
            decision: 'set',
            candidates,
            reason,
            invariants: { ok: true, failures: [] },
        }, text, false);
    }
    const cluster = {
        label: clusterLabel(text, candidates),
        count: candidates.length,
        representatives: candidates.slice(0, 5).map((candidate) => candidate.canonical),
        ask: '你要哪一条？可以按日期、版本或类型收窄。',
    };
    return finish({
        decision: 'cluster',
        candidates,
        reason: `${reason}_cluster`,
        cluster,
        invariants: { ok: true, failures: [] },
    }, text, true);
}
function single(index, objectId, reason, text, direct) {
    if (!direct)
        return ask('weak_alias');
    const candidate = index.candidateOf(objectId, reason, text);
    if (candidate === undefined || candidate.quote === '')
        return ask('no_evidence');
    return finish({
        decision: 'single',
        candidates: [candidate],
        reason,
        invariants: { ok: true, failures: [] },
    }, text, false);
}
function prevRescue(index, text, prevUserText) {
    if (prevUserText === undefined || prevUserText.trim() === '')
        return undefined;
    if (text.length > 6 && !FOLLOW_UP.test(text))
        return undefined;
    const objects = index.prevObjects(prevUserText);
    if (objects.size !== 1)
        return undefined;
    return [...objects][0];
}
function hasDirectEvidence(index, objectId, text, reason) {
    if (reason === 'date_route' || reason === 'concept' || reason === 'anchor' || reason === 'prev_rescue')
        return true;
    const object = index.objectOf(objectId);
    if (object === undefined)
        return false;
    if (object.canonical.length >= 2 && text.includes(object.canonical))
        return true;
    return index.aliasSet(text).has(objectId) && [...index.aliasSet(text)].length === 1;
}
function finish(route, text, cluster) {
    const failures = [];
    if (route.decision === 'single' && route.candidates.length !== 1)
        failures.push('single_count');
    if (route.decision === 'set' && (route.candidates.length < 2 || route.candidates.length > 5))
        failures.push('set_size');
    if (route.decision === 'cluster') {
        if (route.cluster === undefined)
            failures.push('cluster_missing');
        else if (route.cluster.count !== route.candidates.length)
            failures.push('cluster_count');
        else if (route.cluster.representatives.length > 5)
            failures.push('cluster_reps');
    }
    if (route.decision === 'ask' && route.candidates.length !== 0)
        failures.push('ask_candidates');
    if (!cluster && route.candidates.some((candidate) => candidate.quote.trim() === ''))
        failures.push('empty_quote');
    route.invariants = { ok: failures.length === 0, failures };
    if (!route.invariants.ok)
        return ask(`invariant:${failures.join(',')}`);
    return route;
}
function ask(reason) {
    return {
        decision: 'ask',
        candidates: [],
        reason,
        invariants: { ok: true, failures: [] },
    };
}
function clusterLabel(text, candidates) {
    const trimmed = text.trim();
    if (trimmed.length > 0 && trimmed.length <= 24)
        return trimmed;
    const first = candidates[0]?.canonical ?? '对象集合';
    return first.slice(0, 24);
}
function normalize(text) {
    return String(text ?? '').replace(/\u3000/gu, ' ').trim();
}
