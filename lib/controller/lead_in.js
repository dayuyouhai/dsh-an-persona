const LEAD_PREFIX = 6;
function skeleton(text) {
    return text.replace(/[\s\p{P}\p{S}]/gu, '');
}
export function isRepeatLeadIn(message, spoken) {
    const next = skeleton(message);
    if (next === '')
        return true;
    return spoken.some((old) => {
        const prev = skeleton(old);
        if (prev === next)
            return true;
        return prev.length >= LEAD_PREFIX && next.length >= LEAD_PREFIX
            && prev.slice(0, LEAD_PREFIX) === next.slice(0, LEAD_PREFIX);
    });
}
export function pushLeadIn(list, message) {
    if (isRepeatLeadIn(message, list))
        return false;
    list.push(message);
    return true;
}
