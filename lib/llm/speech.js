const SPEECH_NOISE = /[\s，。！？、；：""''「」『』…—\-·]/g;
const BRIDGE = /(我刚刚|我刚才|刚才|突然想到|不知道为什么|说到|想起来|之前|上次|你刚说|你说)/;
function normalize(text) {
    return text.replace(SPEECH_NOISE, '');
}
export function isMindEcho(mind, messages) {
    if (mind === undefined || mind.trim() === '' || messages.length === 0)
        return false;
    const thought = normalize(mind);
    const said = normalize(messages.join(''));
    if (thought === '' || said === '')
        return false;
    if (said === thought)
        return true;
    return said.length <= thought.length + 4 && said.includes(thought);
}
export function hasBridge(text) {
    return BRIDGE.test(text);
}
export const WAKE_ANCHOR_STALE_MS = 2 * 60 * 60 * 1000;
const WAKE_ANCHOR_MIN = 4;
export function hasWakeAnchor(messages, anchors) {
    const said = normalize(messages.join(''));
    if (said.length < WAKE_ANCHOR_MIN)
        return false;
    for (const raw of anchors) {
        if (raw === undefined)
            continue;
        const anchor = normalize(raw);
        if (anchor.length < WAKE_ANCHOR_MIN)
            continue;
        for (let index = 0; index <= anchor.length - WAKE_ANCHOR_MIN; index += 1) {
            if (said.includes(anchor.slice(index, index + WAKE_ANCHOR_MIN)))
                return true;
        }
    }
    return false;
}
export function isStaleWakeEntry(entry, now, windowMs = WAKE_ANCHOR_STALE_MS) {
    const raw = entry.lastAt ?? entry.firstAt;
    if (raw === undefined)
        return false;
    const at = Date.parse(raw);
    if (!Number.isFinite(at))
        return false;
    return now - at > windowMs;
}
