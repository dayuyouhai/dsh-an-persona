import { emptyLifePlans, normalizeLifePlans, renderPlanLines, viewLifePlans } from './life_plan.js';
export const LIFE_STATE_VERSION = 1;
export const LIFE_SCENE_FRESH_MS = 6 * 60 * 60_000;
export const LIFE_TIMED_RENDER_HORIZON_MS = 12 * 60 * 60_000;
export const LIFE_MAX_CONTACTS = 3;
export const DURATION_POLICY = {
    moment: { softMs: 2 * 60_000, hardMs: 10 * 60_000 },
    contact: { softMs: 15 * 60_000, hardMs: 60 * 60_000 },
    scene: { softMs: 6 * 60 * 60_000, hardMs: 12 * 60 * 60_000 },
};
function iso(ms) {
    return new Date(ms).toISOString();
}
function msOf(value) {
    if (value === undefined)
        return undefined;
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : undefined;
}
function clampConfidence(value) {
    return typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0.5;
}
export function compactLifeText(value) {
    return value.replace(/\s+/gu, '');
}
export function textFromQuote(text, quote) {
    const said = compactLifeText(quote ?? '');
    const shape = compactLifeText(text ?? '');
    return said !== '' && shape !== '' && said.includes(shape);
}
export function emptyLifeFrame() {
    return { version: LIFE_STATE_VERSION, contacts: [], plans: emptyLifePlans() };
}
function normalizeScene(raw) {
    if (typeof raw !== 'object' || raw === null)
        return undefined;
    const item = raw;
    if (typeof item['text'] !== 'string' || item['text'].trim() === '')
        return undefined;
    const at = typeof item['at'] === 'string' ? item['at'] : '';
    const lastConfirmedAt = typeof item['lastConfirmedAt'] === 'string' ? item['lastConfirmedAt'] : at;
    if (lastConfirmedAt === '')
        return undefined;
    const presence = item['presence'];
    return {
        text: item['text'].trim().slice(0, 120),
        ...(presence === 'together' || presence === 'alone' || presence === 'unknown' ? { presence } : {}),
        at: at === '' ? lastConfirmedAt : at,
        lastConfirmedAt,
        source: item['source'] === 'world' ? 'world' : item['source'] === 'self' ? 'self' : 'user',
        quote: typeof item['quote'] === 'string' ? item['quote'] : item['text'].trim().slice(0, 300),
        confidence: clampConfidence(typeof item['confidence'] === 'number' ? item['confidence'] : undefined),
    };
}
function normalizeTimed(raw, kind) {
    if (typeof raw !== 'object' || raw === null)
        return undefined;
    const item = raw;
    if (typeof item['text'] !== 'string' || item['text'].trim() === '')
        return undefined;
    const duration = item['duration'] === 'moment' || item['duration'] === 'scene' || item['duration'] === 'contact'
        ? item['duration']
        : 'contact';
    const lastConfirmedAt = typeof item['lastConfirmedAt'] === 'string' ? item['lastConfirmedAt'] : '';
    if (lastConfirmedAt === '')
        return undefined;
    const startedAt = typeof item['startedAt'] === 'string' ? item['startedAt'] : lastConfirmedAt;
    const softUntil = typeof item['softUntil'] === 'string' ? item['softUntil'] : iso((msOf(lastConfirmedAt) ?? Date.now()) + DURATION_POLICY[duration].softMs);
    const hardUntil = typeof item['hardUntil'] === 'string' ? item['hardUntil'] : iso((msOf(lastConfirmedAt) ?? Date.now()) + DURATION_POLICY[duration].hardMs);
    const base = {
        text: item['text'].trim().slice(0, 120),
        duration,
        startedAt,
        lastConfirmedAt,
        softUntil,
        hardUntil,
        ...(typeof item['closedAt'] === 'string' ? { closedAt: item['closedAt'] } : {}),
        source: item['source'] === 'world' ? 'world' : item['source'] === 'self' ? 'self' : 'user',
        quote: typeof item['quote'] === 'string' ? item['quote'] : item['text'].trim().slice(0, 300),
        confidence: clampConfidence(typeof item['confidence'] === 'number' ? item['confidence'] : undefined),
    };
    if (kind === 'activity')
        return { id: 'A1', ...base };
    const id = typeof item['id'] === 'string' && /^C\d{1,2}$/u.test(item['id']) ? item['id'] : 'C1';
    const contactKind = item['kind'] === 'hug' || item['kind'] === 'lean' || item['kind'] === 'hand' || item['kind'] === 'lap' || item['kind'] === 'custom'
        ? item['kind']
        : 'custom';
    return { id, kind: contactKind, ...base };
}
export function normalizeLifeFrame(raw) {
    if (raw === undefined)
        return emptyLifeFrame();
    if (typeof raw !== 'object' || raw === null)
        return undefined;
    const item = raw;
    if (item['version'] !== LIFE_STATE_VERSION)
        return undefined;
    const scene = normalizeScene(item['scene']);
    const activity = normalizeTimed(item['activity'], 'activity');
    const contactsRaw = Array.isArray(item['contacts']) ? item['contacts'] : [];
    const contacts = contactsRaw
        .map((contact) => normalizeTimed(contact, 'contact'))
        .filter((contact) => contact !== undefined)
        .sort((left, right) => right.lastConfirmedAt.localeCompare(left.lastConfirmedAt))
        .slice(0, LIFE_MAX_CONTACTS);
    return {
        version: LIFE_STATE_VERSION,
        ...(scene === undefined ? {} : { scene }),
        ...(activity === undefined ? {} : { activity }),
        contacts,
        plans: normalizeLifePlans(item['plans']),
        ...(typeof item['updatedAt'] === 'string' ? { updatedAt: item['updatedAt'] } : {}),
    };
}
export function sceneStatusAt(scene, nowMs) {
    const last = msOf(scene.lastConfirmedAt);
    if (last === undefined)
        return 'stale';
    return nowMs <= last + LIFE_SCENE_FRESH_MS ? 'active' : 'stale';
}
export function timedStatusAt(item, nowMs) {
    if (item.closedAt !== undefined)
        return 'closed';
    const soft = msOf(item.softUntil);
    const hard = msOf(item.hardUntil);
    if (soft === undefined || hard === undefined)
        return 'stale';
    if (nowMs <= soft)
        return 'active';
    if (nowMs <= hard)
        return 'stale';
    return 'expired';
}
function ageText(at, nowMs) {
    const started = msOf(at);
    if (started === undefined)
        return '';
    const ms = Math.max(0, nowMs - started);
    if (ms < 60_000)
        return '刚刚';
    if (ms < 60 * 60_000)
        return `${Math.floor(ms / 60_000)} 分钟前`;
    if (ms < 24 * 60 * 60_000)
        return `${Math.floor(ms / (60 * 60_000))} 小时前`;
    return `${Math.floor(ms / (24 * 60 * 60_000))} 天前`;
}
function tooOldForPrompt(item, nowMs) {
    const last = msOf(item.lastConfirmedAt);
    return last === undefined || nowMs - last > LIFE_TIMED_RENDER_HORIZON_MS;
}
function presenceText(presence) {
    if (presence === 'together')
        return '，和你一起';
    if (presence === 'alone')
        return '，一个人';
    return '';
}
function viewItem(kind, item, status, nowMs) {
    const timed = 'duration' in item ? item : undefined;
    return {
        id: kind === 'scene' ? 'S1' : 'id' in item ? item.id : 'A1',
        kind,
        text: item.text,
        status,
        ...('presence' in item && item.presence !== undefined ? { presence: item.presence } : {}),
        ...(timed === undefined ? {} : { duration: timed.duration }),
        ...('startedAt' in item ? { startedAt: item.startedAt } : {}),
        lastConfirmedAt: item.lastConfirmedAt,
        ...('softUntil' in item ? { softUntil: item.softUntil } : {}),
        ...('hardUntil' in item ? { hardUntil: item.hardUntil } : {}),
        ...('closedAt' in item && item.closedAt !== undefined ? { closedAt: item.closedAt } : {}),
        source: item.source,
        quote: item.quote,
        ageMs: Math.max(0, nowMs - (msOf(item.lastConfirmedAt) ?? nowMs)),
    };
}
export function viewLifeState(frame, nowMs) {
    return {
        ...(frame.scene === undefined ? {} : { scene: viewItem('scene', frame.scene, sceneStatusAt(frame.scene, nowMs), nowMs) }),
        ...(frame.activity === undefined ? {} : { activity: viewItem('activity', frame.activity, timedStatusAt(frame.activity, nowMs), nowMs) }),
        contacts: frame.contacts.map((contact) => viewItem('contact', contact, timedStatusAt(contact, nowMs), nowMs)),
        plans: viewLifePlans(frame.plans ?? [], nowMs),
        ...(frame.updatedAt === undefined ? {} : { updatedAt: frame.updatedAt }),
    };
}
export function renderLifeState(frame, nowMs) {
    const view = viewLifeState(frame, nowMs);
    const lines = [];
    if (view.scene !== undefined) {
        const prefix = view.scene.status === 'active' ? '现在' : '上次知道';
        lines.push(`${prefix}：${view.scene.text}${presenceText(view.scene.presence)}`);
    }
    if (view.activity !== undefined) {
        const item = view.activity;
        if (!tooOldForPrompt(item, nowMs)) {
            if (item.status === 'active')
                lines.push(`现在：${item.text}`);
            else if (item.status === 'stale')
                lines.push(`刚才：${item.text}（${ageText(item.lastConfirmedAt, nowMs)}还在）`);
            else if (item.status === 'closed') {
                if ((msOf(item.closedAt) ?? 0) > nowMs - 2 * 60 * 60_000)
                    lines.push(`刚才：${item.text}（已结束）`);
                else
                    lines.push(`上次知道：${item.text}（已结束）`);
            }
            else
                lines.push(`上次知道：${item.text}，后来没有记录`);
        }
    }
    for (const item of view.contacts) {
        if (tooOldForPrompt(item, nowMs))
            continue;
        if (item.status === 'active')
            lines.push(`现在：${item.text}`);
        else if (item.status === 'stale')
            lines.push(`刚才：${item.text}（${ageText(item.lastConfirmedAt, nowMs)}还在）`);
        else if (item.status === 'closed') {
            if ((msOf(item.closedAt) ?? 0) > nowMs - 2 * 60 * 60_000)
                lines.push(`刚才：${item.text}（已结束）`);
        }
        else
            lines.push(`上次知道：${item.text}，后来没有记录`);
    }
    return [...lines.slice(0, 6), ...renderPlanLines(view.plans, nowMs)].map((line) => line.slice(0, 120));
}
function durationOf(patch) {
    if (patch.duration === 'moment' || patch.duration === 'contact' || patch.duration === 'scene')
        return patch.duration;
    return 'contact';
}
function timedFields(duration, atMs) {
    return {
        duration,
        startedAt: iso(atMs),
        lastConfirmedAt: iso(atMs),
        softUntil: iso(atMs + DURATION_POLICY[duration].softMs),
        hardUntil: iso(atMs + DURATION_POLICY[duration].hardMs),
    };
}
function sameScene(scene, patch) {
    return compactLifeText(scene.text) === compactLifeText(patch.text ?? '');
}
function applyScene(frame, patch, atMs) {
    if (patch.text === undefined || patch.text.trim() === '')
        return { frame, reason: 'scene-needs-text' };
    if (!textFromQuote(patch.text, patch.quote))
        return { frame, reason: 'text-not-from-quote' };
    const same = frame.scene !== undefined && sameScene(frame.scene, patch);
    const scene = {
        text: patch.text.trim().slice(0, 120),
        ...(patch.presence === undefined
            ? (same && frame.scene?.presence !== undefined ? { presence: frame.scene.presence } : {})
            : { presence: patch.presence }),
        at: same && frame.scene !== undefined ? frame.scene.at : iso(atMs),
        lastConfirmedAt: iso(atMs),
        source: patch.source,
        quote: patch.quote.slice(0, 300),
        confidence: clampConfidence(patch.confidence),
    };
    const contacts = patch.presence === 'alone'
        ? frame.contacts.map((contact) => contact.closedAt === undefined ? { ...contact, closedAt: iso(atMs) } : contact)
        : frame.contacts;
    return { frame: { ...frame, scene, contacts, updatedAt: iso(atMs) } };
}
function applyActivity(frame, patch, atMs) {
    if (patch.op === 'open') {
        if (patch.text === undefined || patch.text.trim() === '')
            return { frame, reason: 'activity-needs-text' };
        if (!textFromQuote(patch.text, patch.quote))
            return { frame, reason: 'text-not-from-quote' };
        const same = frame.activity !== undefined && compactLifeText(frame.activity.text) === compactLifeText(patch.text);
        const duration = patch.duration === undefined && same ? frame.activity.duration : durationOf(patch);
        const next = same
            ? { ...frame.activity, lastConfirmedAt: iso(atMs), softUntil: iso(atMs + DURATION_POLICY[duration].softMs), hardUntil: iso(atMs + DURATION_POLICY[duration].hardMs), closedAt: undefined }
            : { id: 'A1', text: patch.text.trim().slice(0, 120), ...timedFields(duration, atMs), source: patch.source, quote: patch.quote.slice(0, 300), confidence: clampConfidence(patch.confidence) };
        return { frame: { ...frame, activity: next, updatedAt: iso(atMs) } };
    }
    if (frame.activity === undefined)
        return { frame, reason: 'activity-missing' };
    if (patch.ref !== undefined && patch.ref !== frame.activity.id)
        return { frame, reason: 'ref-mismatch' };
    if (patch.op === 'confirm') {
        if (patch.text !== undefined && !textFromQuote(patch.text, patch.quote))
            return { frame, reason: 'text-not-from-quote' };
        const duration = patch.duration === undefined ? frame.activity.duration : durationOf(patch);
        const next = {
            ...frame.activity,
            lastConfirmedAt: iso(atMs),
            softUntil: iso(atMs + DURATION_POLICY[duration].softMs),
            hardUntil: iso(atMs + DURATION_POLICY[duration].hardMs),
            closedAt: undefined,
        };
        return { frame: { ...frame, activity: next, updatedAt: iso(atMs) } };
    }
    if (patch.op === 'close') {
        return { frame: { ...frame, activity: { ...frame.activity, closedAt: iso(atMs) }, updatedAt: iso(atMs) } };
    }
    return { frame, reason: 'unsupported-op' };
}
function nextContactId(contacts) {
    const used = new Set(contacts.map((contact) => contact.id));
    for (let n = 1; n < 100; n += 1) {
        const id = `C${n}`;
        if (!used.has(id))
            return id;
    }
    return 'C1';
}
function applyContact(frame, patch, atMs) {
    if (patch.op === 'open') {
        if (patch.text === undefined || patch.text.trim() === '')
            return { frame, reason: 'contact-needs-text' };
        if (!textFromQuote(patch.text, patch.quote))
            return { frame, reason: 'text-not-from-quote' };
        const same = frame.contacts.find((contact) => compactLifeText(contact.text) === compactLifeText(patch.text ?? ''));
        if (same !== undefined) {
            return applyContact(frame, { ...patch, op: 'confirm', ref: same.id, duration: patch.duration ?? same.duration }, atMs);
        }
        const contact = {
            id: nextContactId(frame.contacts),
            kind: patch.kind ?? 'custom',
            text: patch.text.trim().slice(0, 120),
            ...timedFields(durationOf(patch), atMs),
            source: patch.source,
            quote: patch.quote.slice(0, 300),
            confidence: clampConfidence(patch.confidence),
        };
        const contacts = [...frame.contacts, contact]
            .sort((left, right) => right.lastConfirmedAt.localeCompare(left.lastConfirmedAt))
            .slice(0, LIFE_MAX_CONTACTS);
        return { frame: { ...frame, contacts, updatedAt: iso(atMs) } };
    }
    const contact = frame.contacts.find((item) => item.id === patch.ref);
    if (contact === undefined)
        return { frame, reason: 'contact-missing' };
    if (patch.op === 'confirm') {
        if (patch.text !== undefined && !textFromQuote(patch.text, patch.quote))
            return { frame, reason: 'text-not-from-quote' };
        const duration = patch.duration === undefined ? contact.duration : durationOf(patch);
        const next = {
            ...contact,
            lastConfirmedAt: iso(atMs),
            softUntil: iso(atMs + DURATION_POLICY[duration].softMs),
            hardUntil: iso(atMs + DURATION_POLICY[duration].hardMs),
            closedAt: undefined,
        };
        return { frame: { ...frame, contacts: frame.contacts.map((item) => item.id === contact.id ? next : item), updatedAt: iso(atMs) } };
    }
    if (patch.op === 'close') {
        return {
            frame: {
                ...frame,
                contacts: frame.contacts.map((item) => item.id === contact.id ? { ...item, closedAt: iso(atMs) } : item),
                updatedAt: iso(atMs),
            },
        };
    }
    return { frame, reason: 'unsupported-op' };
}
export function applyLifePatch(frame, patch, atMs) {
    if (patch.op === 'set' || patch.slot === 'scene') {
        if (patch.op !== 'set')
            return { frame, reason: 'scene-only-set' };
        return applyScene(frame, patch, atMs);
    }
    if (patch.slot === 'activity')
        return applyActivity(frame, patch, atMs);
    return applyContact(frame, patch, atMs);
}
export function lifePatchRefOf(frame, slot) {
    if (slot === 'activity')
        return frame.activity === undefined ? [] : [frame.activity.id];
    return frame.contacts.map((contact) => contact.id);
}
