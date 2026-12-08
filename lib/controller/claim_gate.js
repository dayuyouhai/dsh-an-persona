import { hasBridge } from '../llm/speech.js';
function normalize(text) {
    return text
        .replace(/\s+/gu, '')
        .replace(/[，。！？；：、,.!?;:"'“”‘’（）()《》〈〉…—\-]/gu, '');
}
const MIN_EVIDENCE_CHARS = 4;
const ACCUSATION = /(?:你|您)(?:就是|根本|总是|从来|一定|肯定|故意|不想|不爱|不在乎|在敷衍|在躲|骗)/u;
function foundIn(fragment, texts) {
    const needle = normalize(fragment);
    if (needle.length < MIN_EVIDENCE_CHARS)
        return false;
    return texts.some((text) => normalize(text).includes(needle));
}
function bridgeOk(claim, said) {
    const bridge = (claim.bridge ?? '').trim();
    if (bridge !== '')
        return normalize(said).includes(normalize(bridge));
    return hasBridge(said);
}
export function claimGate(input) {
    if (!input.required)
        return undefined;
    const claim = input.claim;
    if (claim === undefined)
        return 'claim-missing';
    if (claim.type === 'speculation')
        return 'claim-speculation';
    if (claim.type === 'state') {
        return ACCUSATION.test(input.said) ? 'claim-accusation' : undefined;
    }
    if (claim.type === 'inference') {
        if ((claim.basedOn ?? []).length === 0)
            return 'claim-unverified';
        return bridgeOk(claim, input.said) ? undefined : 'claim-bridge-missing';
    }
    const evidence = claim.evidence ?? [];
    if (evidence.length === 0)
        return 'claim-unverified';
    return evidence.every((fragment) => foundIn(fragment, input.evidenceTexts))
        ? undefined
        : 'claim-unverified';
}
