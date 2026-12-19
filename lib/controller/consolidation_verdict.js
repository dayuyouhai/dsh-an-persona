const REFUSAL_HINTS = ['无法', '不能', '不便', '抱歉', '换个话题', 'cannot', "can't", 'sorry'];
const REFUSAL_MAX_CHARS = 80;
export function snippetOf(text, limit = 160) {
    return text.replace(/\s+/gu, ' ').trim().slice(0, limit);
}
export function judgeOutput(text) {
    const body = text.trim();
    if (body === '')
        return { failure: 'broken', reason: 'broken:empty-output' };
    if (body.includes('{'))
        return { failure: 'broken', reason: `broken:${snippetOf(body)}` };
    const short = body.length <= REFUSAL_MAX_CHARS;
    if (short && REFUSAL_HINTS.some((hint) => body.includes(hint))) {
        return { failure: 'refused', reason: `refused:${snippetOf(body)}` };
    }
    return { failure: 'broken', reason: `broken:${snippetOf(body)}` };
}
export function retryableFailure(failure) {
    if (failure === undefined)
        return true;
    return failure !== 'no-model' && failure !== 'empty-batch' && failure !== 'store';
}
export function environmentFailure(failure) {
    return failure === 'timeout' || failure === 'queue-full';
}
export function environmentReason(reason) {
    const text = reason.trim();
    return text.startsWith('timeout-') ||
        text.startsWith('timeout:') ||
        text === 'queue-full' ||
        text === 'busy' ||
        text === 'foreground' ||
        text === 'no-model' ||
        text.includes('This operation was aborted');
}
