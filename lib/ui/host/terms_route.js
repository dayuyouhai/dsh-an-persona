import { readJsonBody, sendJson } from './http.js';
export async function handleTerms(req, res, deps) {
    let body;
    try {
        body = await readJsonBody(req, 4 * 1024);
    }
    catch (error) {
        sendJson(res, 400, {
            ok: false,
            error: { code: 'bad-body', message: error instanceof Error ? error.message : String(error) },
        });
        return;
    }
    const row = typeof body === 'object' && body !== null ? body : {};
    const text = typeof row['text'] === 'string' ? row['text'].trim() : '';
    if (text === '') {
        sendJson(res, 400, { ok: false, error: { code: 'text-required', message: '要给一个要取消的叫法' } });
        return;
    }
    const raw = typeof row['side'] === 'string' ? row['side'].trim() : '';
    if (raw !== '' && raw !== 'owner' && raw !== 'self' && raw !== 'selfref') {
        sendJson(res, 400, { ok: false, error: { code: 'bad-side', message: 'side 只能是 owner、self 或 selfref' } });
        return;
    }
    const side = raw === 'selfref' ? 'selfref' : raw === 'self' ? 'self' : 'owner';
    const notes = deps.people.apply(side === 'self'
        ? { dropSelfTerms: [text], terms: [], basedOn: [] }
        : side === 'selfref'
            ? { dropSelfRefs: [text], terms: [], basedOn: [] }
            : { dropTerms: [text], terms: [], basedOn: [] });
    sendJson(res, 200, { ok: true, notes });
}
