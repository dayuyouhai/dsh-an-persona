import { readJsonBody, sendJson } from './http.js';
import { MAX_IMPRESSION_TEXT } from '../../memory/people_actions.js';
export async function handlePersonRetire(req, res, deps) {
    let body;
    try {
        body = await readJsonBody(req, 4 * 1024);
    }
    catch (error) {
        sendJson(res, 400, { ok: false, error: { code: 'bad-body', message: error instanceof Error ? error.message : String(error) } });
        return;
    }
    const row = typeof body === 'object' && body !== null ? body : {};
    const who = typeof row['who'] === 'string' ? row['who'].trim() : '';
    const id = typeof row['id'] === 'string' ? row['id'].trim() : '';
    if (who === '' || id === '') {
        sendJson(res, 400, { ok: false, error: { code: 'bad-body', message: 'who/id required' } });
        return;
    }
    if (deps.facts?.isFactId(id) === true) {
        sendJson(res, 409, { ok: false, error: { code: 'fact-readonly', message: '事实请走 /facts/:id/retract' } });
        return;
    }
    const ok = deps.people.retireImpression(who, id);
    sendJson(res, ok ? 200 : 404, ok ? { ok: true } : { ok: false, error: { code: 'not-found' } });
}
export async function handlePersonRevise(req, res, deps) {
    let body;
    try {
        body = await readJsonBody(req, 4 * 1024);
    }
    catch (error) {
        sendJson(res, 400, { ok: false, error: { code: 'bad-body', message: error instanceof Error ? error.message : String(error) } });
        return;
    }
    const row = typeof body === 'object' && body !== null ? body : {};
    const who = typeof row['who'] === 'string' ? row['who'].trim() : '';
    const id = typeof row['id'] === 'string' ? row['id'].trim() : '';
    const text = typeof row['text'] === 'string' ? row['text'].trim() : '';
    if (who === '' || id === '' || text === '') {
        sendJson(res, 400, { ok: false, error: { code: 'bad-body', message: 'who/id/text required' } });
        return;
    }
    if (text.length > MAX_IMPRESSION_TEXT) {
        sendJson(res, 400, { ok: false, error: { code: 'text-too-long', message: `${MAX_IMPRESSION_TEXT} 字以内` } });
        return;
    }
    if (deps.facts?.isFactId(id) === true) {
        sendJson(res, 409, { ok: false, error: { code: 'fact-readonly', message: '事实请走 /facts/:id/revise' } });
        return;
    }
    const ok = deps.people.reviseImpression(who, id, text);
    sendJson(res, ok ? 200 : 404, ok ? { ok: true } : { ok: false, error: { code: 'not-found' } });
}
export async function handlePersonDelete(req, res, deps) {
    let body;
    try {
        body = await readJsonBody(req, 4 * 1024);
    }
    catch (error) {
        sendJson(res, 400, { ok: false, error: { code: 'bad-body', message: error instanceof Error ? error.message : String(error) } });
        return;
    }
    const row = typeof body === 'object' && body !== null ? body : {};
    const who = typeof row['who'] === 'string' ? row['who'].trim() : '';
    if (who === '') {
        sendJson(res, 400, { ok: false, error: { code: 'bad-body', message: 'who required' } });
        return;
    }
    if (deps.facts?.hasActiveFor(who) === true) {
        sendJson(res, 409, { ok: false, error: { code: 'fact-active', message: '先收回该人的事实 claim，再删卡' } });
        return;
    }
    const result = deps.people.deleteCard(who);
    if (result.ok) {
        sendJson(res, 200, { ok: true });
        return;
    }
    sendJson(res, result.code === 'owner' ? 403 : 404, {
        ok: false,
        error: { code: result.code === 'owner' ? 'owner-protected' : 'not-found' },
    });
}
