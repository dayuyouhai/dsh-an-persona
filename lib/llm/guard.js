export class GuardBlockedError extends Error {
    code;
    constructor(code, message) {
        super(message);
        this.name = 'GuardBlockedError';
        this.code = code;
    }
}
const HARD = new Set([
    'fact_extract',
    'memory_write',
    'tool_args',
    'scheduled_send',
    'diary',
]);
function purposeOf(input) {
    if (typeof input !== 'object' || input === null)
        return 'chat';
    const raw = input.purpose;
    if (raw === 'chat' || raw === 'fact_extract' || raw === 'memory_write' ||
        raw === 'tool_args' || raw === 'scheduled_send' || raw === 'diary' ||
        raw === 'image_caption' || raw === 'creative')
        return raw;
    return 'chat';
}
function evidenceOf(input) {
    if (typeof input !== 'object' || input === null)
        return [];
    const raw = input.evidence;
    return Array.isArray(raw) ? raw : [];
}
function forwardInput(input) {
    if (typeof input !== 'object' || input === null)
        return input;
    const copy = { ...input };
    delete copy['purpose'];
    delete copy['evidence'];
    delete copy['verify'];
    delete copy['onChunk'];
    return copy;
}
function textOf(chunk) {
    if (typeof chunk !== 'object' || chunk === null)
        return '';
    const row = chunk;
    return row['type'] === 'text-delta' && typeof row['text'] === 'string' ? row['text'] : '';
}
export function createGuardedLlm(inner) {
    return {
        async *stream(input) {
            const purpose = purposeOf(input);
            if (!HARD.has(purpose)) {
                yield* inner.stream(forwardInput(input));
                return;
            }
            const evidence = evidenceOf(input);
            if (evidence.length === 0) {
                throw new GuardBlockedError('no-evidence', `${purpose} 没有证据，未调用模型`);
            }
            const forward = forwardInput(input);
            const buffered = [];
            const onChunk = typeof input === 'object' && input !== null
                ? input.onChunk
                : undefined;
            for await (const chunk of inner.stream(forward)) {
                buffered.push(chunk);
                if (typeof onChunk === 'function')
                    onChunk(chunk);
            }
            const raw = buffered.map(textOf).join('');
            if (typeof input === 'object' && input !== null) {
                const verify = input.verify;
                if (typeof verify === 'function') {
                    let ok = false;
                    try {
                        ok = await verify(raw);
                    }
                    catch (error) {
                        throw new GuardBlockedError('verify-failed', error instanceof Error ? error.message : String(error));
                    }
                    if (!ok)
                        throw new GuardBlockedError('verify-rejected', `${purpose} 输出未通过校验`);
                }
            }
            for (const chunk of buffered)
                yield chunk;
        },
    };
}
