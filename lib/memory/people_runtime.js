import { DEFAULT_WHO, createEventCache, createEventLog } from './events.js';
import { OWNER_SCOPE, scopeKind } from '../core/scope.js';
import { personOfScope } from '../core/identity.js';
import { applyConsolidation, buildCard, createCard, mergeOwnerPatch, } from './people.js';
import { dropCard, labelCard, panelCards } from './people_panel.js';
import { activeImpressions, briefImpression, closeImpressions, countTermUse, impressionId, isOpenPending, selfTermsOf, termsOf, } from './people_belief.js';
import { mergeImpression } from './people_merge.js';
import { createJudgmentApi } from './people_judgments.js';
import { factsFromCard } from './people_facts.js';
import { retireImpression, reviseImpression } from './people_actions.js';
import { buildTodos, pendingProposals, } from './people_todo.js';
import { createTodoDraftStore } from './todo_drafts.js';
import { dueReminders as pickDueReminders, nextDueReminder as pickNextDueReminder, markReminded, settleReminded, setDue, REMIND_POLICY_DEFAULTS, } from './people_remind.js';
import { currentTermsOf, describePersonParts } from './people_present.js';
import { createTermHeardStore, createTermPrefStore } from './term_pref.js';
export function createPeopleRuntime(deps) {
    const log = createEventLog(deps.records);
    const termPref = createTermPrefStore(deps.records);
    const termHeard = createTermHeardStore(deps.records);
    const personOf = deps.personOf ?? personOfScope;
    const events = createEventCache(log);
    const baseCard = () => deps.people?.load(personOf(DEFAULT_WHO)) ?? createCard({ who: personOf(DEFAULT_WHO), owner: true, name: '', role: '' });
    const labeled = (card) => labelCard(card, deps.labelFor);
    const withFacts = (card) => deps.facts === undefined ? card : { ...card, facts: deps.facts.active(card.who) };
    const decorated = (card) => withFacts(labeled(card));
    const ownerCard = () => decorated(buildCard(baseCard(), events(), undefined, undefined, personOf));
    const ownerLines = (focus) => {
        const card = ownerCard();
        const { current, selfCurrent, selfRef } = currentTermsOf(card, {
            ...(termPref.current()?.text === undefined ? {} : { preferred: termPref.current()?.text }),
            ...(termHeard.latest()?.text === undefined ? {} : { heard: termHeard.latest()?.text }),
        });
        const speaking = { speaking: true, ...(current === undefined ? {} : { current }), ...(selfCurrent === undefined ? {} : { selfCurrent }), ...(selfRef === undefined ? {} : { selfRef }), ...(focus === undefined ? {} : { focus }) };
        if (card.firstSeen !== '')
            return describePersonParts(card, speaking);
        const first = deps.firstChatAt();
        return first === undefined
            ? describePersonParts(card, speaking)
            : describePersonParts({ ...card, firstSeen: first }, speaking);
    };
    const cardFor = (scope) => {
        if (scope === OWNER_SCOPE)
            return ownerCard();
        if (scopeKind(scope) !== 'person')
            return undefined;
        const card = deps.people?.load(personOf(scope));
        return card === undefined ? undefined : decorated(buildCard(card, events(), undefined, undefined, personOf));
    };
    const ensureCard = (scope) => {
        if (scope === OWNER_SCOPE)
            return ownerCard();
        if (scopeKind(scope) !== 'person')
            return undefined;
        const personId = personOf(scope);
        const existing = deps.people?.load(personId);
        if (existing !== undefined)
            return decorated(buildCard(existing, events(), undefined, undefined, personOf));
        const card = createCard({ who: personId, owner: false, name: '', role: '' });
        deps.people?.save(card);
        return decorated(buildCard(card, events(), undefined, undefined, personOf));
    };
    const linesFor = (scope, focus) => {
        if (scope === OWNER_SCOPE)
            return ownerLines(focus);
        if (scopeKind(scope) !== 'person')
            return undefined;
        const card = cardFor(scope);
        if (card === undefined)
            return undefined;
        return describePersonParts(card, {
            speaking: true,
            displayName: deps.labelFor?.(scope),
            ...(focus === undefined ? {} : { focus }),
        });
    };
    const applyToCard = (resolve) => {
        const card = ownerCard();
        const impressions = resolve(card);
        if (impressions === card.impressions)
            return 0;
        let changed = 0;
        for (let index = 0; index < impressions.length; index += 1) {
            if (impressions[index] !== card.impressions[index])
                changed += 1;
        }
        deps.people?.save({ ...card, impressions });
        return changed;
    };
    const judgments = createJudgmentApi({ cardFor, applyToCard });
    const drafts = createTodoDraftStore(deps.records);
    const confirmedDues = () => new Set(ownerCard()
        .impressions.filter((item) => item.kind === 'pending' && item.dueAt !== undefined && item.dueAt !== '')
        .map((item) => item.dueAt));
    const shadowDrafts = () => {
        const list = drafts.all();
        if (list.length === 0)
            return [];
        const dues = confirmedDues();
        if (dues.size === 0)
            return [];
        return list.filter((draft) => draft.dueAt !== undefined && dues.has(draft.dueAt));
    };
    const dropShadowDrafts = () => {
        const shadow = shadowDrafts();
        if (shadow.length > 0)
            drafts.remove(shadow.map((draft) => draft.id));
    };
    return {
        log,
        all: () => events(),
        ownerCard,
        ...judgments,
        cards: () => panelCards((deps.people?.loadAll() ?? []).map(withFacts), events(), deps.accounts?.() ?? [], personOf, deps.labelFor),
        cardFor,
        retireImpression: (who, id) => retireImpression(deps.people, who, id),
        reviseImpression: (who, id, text) => reviseImpression(deps.people, who, id, text),
        deleteCard: (who) => dropCard(who, deps.people, deps.unlinkPerson),
        ensureCard,
        personLines: (scope = OWNER_SCOPE) => linesFor(scope)?.identity ?? [],
        personNote: (scope = OWNER_SCOPE, focus) => linesFor(scope, focus)?.volatile ?? [],
        calls: () => termsOf(ownerCard()),
        selfCalls: () => selfTermsOf(ownerCard()),
        noteCalls: (said) => {
            const card = ownerCard();
            const next = countTermUse(card.terms, said);
            if (next.hits === 0)
                return 0;
            deps.people?.save({ ...card, terms: next.list });
            return next.hits;
        },
        noteSelfCalls: (said) => {
            const card = ownerCard();
            const next = countTermUse(card.selfTerms, said);
            if (next.hits === 0)
                return 0;
            deps.people?.save({ ...card, selfTerms: next.list });
            return next.hits;
        },
        preferredTerm: () => termPref.current()?.text,
        hasOpenPending: () => {
            const top = briefImpression(ownerCard().impressions);
            return top !== undefined && isOpenPending(top);
        },
        openImpressionRefs: (scope = OWNER_SCOPE) => {
            const card = cardFor(scope);
            if (card === undefined)
                return [];
            const open = activeImpressions(card.impressions).filter((item) => item.closed !== true && item.kind !== 'fact');
            const pending = open.filter((item) => item.kind === 'pending');
            const rest = open.filter((item) => item.kind !== 'pending');
            return [...pending, ...rest].slice(0, 20).map((item) => ({
                id: item.id,
                text: item.text,
                kind: item.kind,
            }));
        },
        openFactRefs: (scope = OWNER_SCOPE) => {
            const card = cardFor(scope);
            if (card === undefined)
                return [];
            return factsFromCard(card).slice(0, 10).map((item) => ({ id: item.id, text: item.text }));
        },
        saveOwner: (patch) => {
            const next = mergeOwnerPatch(ownerCard(), patch);
            if (next === undefined)
                return { ok: false, error: 'no-valid-field' };
            try {
                deps.people?.save(next);
                return { ok: true, card: decorated(buildCard(next, events(), undefined, undefined, personOf)) };
            }
            catch (error) {
                return { ok: false, error: error instanceof Error ? error.message : String(error) };
            }
        },
        todos: () => {
            dropShadowDrafts();
            return buildTodos(ownerCard().impressions, drafts.all());
        },
        closeByIds: (ids) => {
            const targets = new Set(ids.filter((id) => id !== ''));
            if (targets.size === 0)
                return 0;
            const dropped = drafts.all().filter((draft) => targets.has(draft.id));
            if (dropped.length > 0)
                drafts.remove(dropped.map((draft) => draft.id));
            const closed = applyToCard((card) => closeImpressions(card.impressions, ids));
            return closed + dropped.length;
        },
        confirmByIds: (ids) => {
            const targets = new Set(ids.filter((id) => id !== ''));
            if (targets.size === 0)
                return 0;
            const hit = drafts.all().filter((draft) => targets.has(draft.id));
            if (hit.length === 0)
                return 0;
            const card = ownerCard();
            let impressions = card.impressions;
            for (const draft of hit) {
                const evidence = draft.quote === undefined
                    ? undefined : `他说：${draft.quote}；我要做：${draft.action ?? '—'}；算完：${draft.done ?? '—'}`;
                impressions = mergeImpression(impressions, { kind: 'pending', text: draft.text, why: evidence ?? draft.why ?? '他说记着', weight: 3 }, []);
                if (draft.dueAt !== undefined) {
                    impressions = setDue(impressions, [{ id: impressionId('pending', draft.text), at: draft.dueAt }]);
                }
            }
            const work = () => {
                deps.people?.save({ ...card, impressions });
                drafts.remove(hit.map((draft) => draft.id));
            };
            if (deps.records === undefined)
                work();
            else
                deps.records.transact(work);
            return hit.length;
        },
        markAskedByIds: (ids) => drafts.markAsked(ids),
        unasked: (limit = 1) => {
            dropShadowDrafts();
            return pendingProposals(drafts.all())
                .slice(0, limit)
                .map((draft) => ({ id: draft.id, text: draft.text }));
        },
        proposeDrafts: (entries) => {
            const list = entries.filter((entry) => entry.text.trim() !== '');
            if (list.length === 0)
                return 0;
            drafts.prune();
            dropShadowDrafts();
            const dues = confirmedDues();
            const fresh = list.filter((entry) => entry.at === undefined || !dues.has(entry.at));
            drafts.propose(fresh);
            return fresh.length;
        },
        drafts: () => drafts.all(),
        setDueByIds: (entries) => applyToCard((card) => setDue(card.impressions, entries)),
        markRemindedByIds: (ids, policy) => applyToCard((card) => markReminded(card.impressions, ids, Date.now(), policy ?? deps.remindPolicy?.() ?? REMIND_POLICY_DEFAULTS)),
        dueReminders: (at, policy) => pickDueReminders(ownerCard().impressions, at ?? Date.now(), policy ?? deps.remindPolicy?.() ?? REMIND_POLICY_DEFAULTS),
        nextDueReminder: (at, policy) => pickNextDueReminder(ownerCard().impressions, at ?? Date.now(), policy ?? deps.remindPolicy?.() ?? REMIND_POLICY_DEFAULTS),
        settleReminded: (at) => {
            const card = ownerCard();
            const before = card.impressions;
            const after = settleReminded(before, at ?? Date.now(), deps.remindPolicy?.() ?? REMIND_POLICY_DEFAULTS);
            if (after === before)
                return 0;
            const dues = new Set();
            let changed = 0;
            for (let index = 0; index < after.length; index += 1) {
                const item = after[index];
                if (item === undefined || item === before[index])
                    continue;
                changed += 1;
                const due = item.dueAt;
                if (due !== undefined && due !== '')
                    dues.add(due);
            }
            const doomed = drafts.all().filter((draft) => draft.dueAt !== undefined && dues.has(draft.dueAt));
            const work = () => {
                deps.people?.save({ ...card, impressions: after });
                if (doomed.length > 0)
                    drafts.remove(doomed.map((draft) => draft.id));
            };
            if (deps.records === undefined)
                work();
            else
                deps.records.transact(work);
            return changed;
        },
        setTermPref: (text) => termPref.set(text),
        noteTermHeard: (text) => {
            termHeard.note(text);
        },
        apply: (input) => {
            events.refresh();
            const scope = (input.who ?? '').trim() === '' ? DEFAULT_WHO : (input.who ?? '').trim();
            const owner = scope === OWNER_SCOPE;
            const personId = personOf(scope);
            const draftEntries = (owner ? input.todoDrafts ?? [] : [])
                .map((item) => ({ ...item, text: item.text.trim(), why: item.why.trim() }))
                .filter((item) => item.text !== '');
            if (draftEntries.length > 0)
                drafts.propose(draftEntries);
            const base = owner
                ? ownerCard()
                : (deps.people?.load(personId) ?? createCard({ who: personId, owner: false, name: '', role: '' }));
            const incoming = (input.impressions ?? []).filter((item) => item.kind !== 'fact');
            const impressions = owner ? incoming : incoming.filter((item) => item.kind !== 'pending');
            const applied = applyConsolidation(base, {
                ...(input.relation === undefined ? {} : { relation: input.relation }),
                ...(impressions === undefined ? {} : { impressions }),
                ...(input.closes === undefined ? {} : { closes: input.closes }),
                ...(input.confirmed === undefined ? {} : { confirmed: input.confirmed }),
                ...(input.dropTerms === undefined ? {} : { dropTerms: input.dropTerms }),
                ...(input.dropSelfTerms === undefined ? {} : { dropSelfTerms: input.dropSelfTerms }),
                ...(input.dropSelfRefs === undefined ? {} : { dropSelfRefs: input.dropSelfRefs }),
                ...(owner ? {} : { ownerCloseness: ownerCard().relation.closeness }),
                terms: input.terms,
                selfTerms: input.selfTerms, selfRefs: input.selfRefs,
                basedOn: input.basedOn,
            });
            if (!applied.changed)
                return [];
            deps.people?.save(applied.card);
            return [...applied.notes];
        },
        verify: () => [...log.verify(), ...(deps.people?.verify() ?? []), ...(deps.facts?.verify() ?? [])],
    };
}
