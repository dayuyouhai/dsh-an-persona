import { closeImpressions } from './people_belief.js';
export const MAX_IMPRESSION_TEXT = 160;
function editableText(value) {
    return value.replace(/\s+/gu, ' ').trim().slice(0, MAX_IMPRESSION_TEXT);
}
export function retireImpression(people, who, id) {
    const card = people?.load(who);
    if (card === undefined)
        return false;
    const next = closeImpressions(card.impressions, [id]);
    if (next === card.impressions)
        return false;
    people?.save({ ...card, impressions: next });
    return true;
}
export function reviseImpression(people, who, id, text, now = new Date().toISOString()) {
    const card = people?.load(who);
    if (card === undefined)
        return false;
    const target = card.impressions.find((item) => item.id === id);
    if (target === undefined)
        return false;
    const nextText = editableText(text);
    if (nextText === '')
        return false;
    if (nextText === target.text)
        return true;
    const next = card.impressions.map((item) => (item.id === id ? { ...item, text: nextText, lastAt: now } : item));
    people?.save({ ...card, impressions: next });
    return true;
}
