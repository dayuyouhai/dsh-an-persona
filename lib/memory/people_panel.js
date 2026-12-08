import { platformOfScope } from '../core/scope.js';
import { buildCard, sortCards } from './people.js';
import { factsFromCard, visibleImpressions } from './people_facts.js';
export function labelCard(card, labelFor) {
    if (card.name !== '')
        return card;
    const label = labelFor?.(card.who)?.trim();
    return label === undefined || label === '' ? card : { ...card, label };
}
function sourcePlatforms(card, accounts, all, personOf) {
    if (card.owner)
        return [];
    const out = new Set();
    for (const account of accounts) {
        if (account.personId !== card.who)
            continue;
        const platform = platformOfScope(account.sourceScope);
        if (platform !== undefined && platform !== 'person')
            out.add(platform);
    }
    for (const event of all) {
        if (personOf(event.who ?? '') !== card.who)
            continue;
        const platform = platformOfScope(event.who ?? '');
        if (platform !== undefined && platform !== 'person')
            out.add(platform);
    }
    return [...out].sort();
}
function sourced(card, accounts, all, personOf) {
    const sources = sourcePlatforms(card, accounts, all, personOf);
    return sources.length === 0 ? card : { ...card, sources };
}
export function panelCards(cards, all, accounts, personOf, labelFor) {
    return sortCards(cards.map((card) => {
        const built = sourced(labelCard(buildCard(card, all, undefined, undefined, personOf), labelFor), accounts, all, personOf);
        const judgments = visibleImpressions(built.impressions).filter((item) => item.kind !== 'fact');
        const factRows = factsFromCard(card);
        return { ...built, impressions: [...judgments, ...factRows], ...(card.facts === undefined ? {} : { facts: card.facts }) };
    }));
}
export function dropCard(who, store, unlinkPerson) {
    const card = store?.load(who);
    if (card === undefined)
        return { ok: false, code: 'not-found' };
    if (card.owner)
        return { ok: false, code: 'owner' };
    if (store?.remove(who) !== true)
        return { ok: false, code: 'not-found' };
    unlinkPerson?.(who);
    return { ok: true };
}
