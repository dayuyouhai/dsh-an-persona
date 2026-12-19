import { localDateKey, localDateEndMs, localDateStartMs } from './time.js';
export const PLAN_OPEN_LIMIT = 8;
export const PLAN_CLOSED_KEEP = 20;
export const PLAN_CLOSED_VISIBLE_MS = 24 * 60 * 60_000;
export const PLAN_TEXT_MAX = 80;
export const PLAN_PROMPT_MAX = 4;
const PLAN_DATE = /^(\d{4})-(\d{2})-(\d{2})$/u;
const PLAN_ID = /^P\d{1,3}$/u;
function isoOf(ms) {
    return new Date(ms).toISOString();
}
export function parsePlanTime(raw, edge) {
    if (raw === undefined || raw === null)
        return { kind: 'none' };
    if (typeof raw !== 'string')
        return { kind: 'bad' };
    const value = raw.trim();
    if (value === '')
        return { kind: 'none' };
    if (PLAN_DATE.test(value)) {
        const at = edge === 'start' ? localDateStartMs(value) : localDateEndMs(value);
        return at === undefined ? { kind: 'bad' } : { kind: 'date', at };
    }
    const at = Date.parse(value);
    return Number.isFinite(at) ? { kind: 'iso', at } : { kind: 'bad' };
}
function normalizePlanId(raw) {
    if (typeof raw !== 'string')
        return undefined;
    const id = raw.trim().toUpperCase();
    return PLAN_ID.test(id) ? id : undefined;
}
function normalizeSource(raw) {
    return raw === 'chat' || raw === 'wake' || raw === 'panel' ? raw : undefined;
}
function windowOf(rawStart, rawEnd) {
    const start = parsePlanTime(rawStart, 'start');
    const end = parsePlanTime(rawEnd, 'end');
    if (start.kind === 'bad' || end.kind === 'bad')
        return { bad: true };
    if (start.kind !== 'none' && end.kind !== 'none' && end.at < start.at) {
        return { bad: true };
    }
    return {
        ...(start.kind === 'none' ? {} : { startAt: isoOf(start.at) }),
        ...(end.kind === 'none' ? {} : { endAt: isoOf(end.at) }),
    };
}
function validIso(raw) {
    if (typeof raw !== 'string')
        return undefined;
    const at = Date.parse(raw);
    return Number.isFinite(at) ? isoOf(at) : undefined;
}
function normalizeOnePlan(raw) {
    if (typeof raw !== 'object' || raw === null)
        return undefined;
    const item = raw;
    const id = normalizePlanId(item['id']);
    if (id === undefined)
        return undefined;
    if (typeof item['text'] !== 'string')
        return undefined;
    const text = item['text'].trim().slice(0, PLAN_TEXT_MAX);
    if (text === '')
        return undefined;
    const status = item['status'];
    if (status !== 'planned' && status !== 'doing' && status !== 'done' && status !== 'dropped')
        return undefined;
    const createdAt = validIso(item['createdAt']);
    if (createdAt === undefined)
        return undefined;
    const win = windowOf(item['startAt'], item['endAt']);
    if (win.bad === true)
        return undefined;
    const startedAt = validIso(item['startedAt']);
    const endedAt = validIso(item['endedAt']);
    const source = normalizeSource(item['source']);
    return {
        id,
        text,
        status,
        ...(win.startAt === undefined ? {} : { startAt: win.startAt }),
        ...(win.endAt === undefined ? {} : { endAt: win.endAt }),
        createdAt,
        ...(startedAt === undefined ? {} : { startedAt }),
        ...(endedAt === undefined ? {} : { endedAt }),
        ...(source === undefined ? {} : { source }),
    };
}
function trimClosedPlans(plans) {
    const closed = plans
        .filter((plan) => plan.status === 'done' || plan.status === 'dropped')
        .sort((left, right) => (right.endedAt ?? right.createdAt).localeCompare(left.endedAt ?? left.createdAt))
        .slice(0, PLAN_CLOSED_KEEP);
    const keep = new Set(closed);
    return plans.filter((plan) => plan.status === 'planned' || plan.status === 'doing' || keep.has(plan));
}
export function emptyLifePlans() {
    return [];
}
export function normalizeLifePlans(raw) {
    if (!Array.isArray(raw))
        return [];
    const seen = new Set();
    const plans = [];
    for (const item of raw) {
        const plan = normalizeOnePlan(item);
        if (plan === undefined || seen.has(plan.id))
            continue;
        seen.add(plan.id);
        plans.push(plan);
    }
    return trimClosedPlans(plans);
}
function nextPlanId(plans) {
    let max = 0;
    for (const plan of plans) {
        const n = Number(plan.id.slice(1));
        if (Number.isFinite(n) && n > max)
            max = n;
    }
    return `P${max + 1}`;
}
export function applyPlanOps(plans, ops, atMs) {
    const at = isoOf(atMs);
    const next = plans.map((plan) => ({ ...plan }));
    const applied = [];
    const dropped = [];
    for (const op of ops.slice(0, 4)) {
        if (op.op === 'add') {
            const text = typeof op.text === 'string' ? op.text.trim().slice(0, PLAN_TEXT_MAX) : '';
            if (text === '') {
                dropped.push({ op, reason: 'text-empty' });
                continue;
            }
            const win = windowOf(op.startAt, op.endAt);
            if (win.bad === true) {
                dropped.push({ op, reason: 'bad-window' });
                continue;
            }
            if (next.some((plan) => (plan.status === 'planned' || plan.status === 'doing') && plan.text === text)) {
                dropped.push({ op, reason: 'duplicate' });
                continue;
            }
            const open = next.filter((plan) => plan.status === 'planned' || plan.status === 'doing').length;
            if (open >= PLAN_OPEN_LIMIT) {
                dropped.push({ op, reason: 'open-limit' });
                continue;
            }
            const status = op.status === 'doing' ? 'doing' : 'planned';
            next.push({
                id: nextPlanId(next),
                text,
                status,
                ...(win.startAt === undefined ? {} : { startAt: win.startAt }),
                ...(win.endAt === undefined ? {} : { endAt: win.endAt }),
                createdAt: at,
                ...(status === 'doing' ? { startedAt: at } : {}),
                source: 'chat',
            });
            applied.push(op);
            continue;
        }
        const id = normalizePlanId(op.id);
        const plan = id === undefined ? undefined : next.find((candidate) => candidate.id === id);
        if (id === undefined || plan === undefined) {
            dropped.push({ op, reason: 'not-found' });
            continue;
        }
        if (op.op === 'start') {
            if (plan.status !== 'planned') {
                dropped.push({ op, reason: 'not-planned' });
                continue;
            }
            plan.status = 'doing';
            plan.startedAt = at;
            applied.push(op);
            continue;
        }
        if (plan.status !== 'planned' && plan.status !== 'doing') {
            dropped.push({ op, reason: 'not-open' });
            continue;
        }
        plan.status = op.op === 'done' ? 'done' : 'dropped';
        plan.endedAt = at;
        applied.push(op);
    }
    return { applied, dropped, plans: applied.length === 0 ? plans : trimClosedPlans(next) };
}
function phaseOf(plan, nowMs) {
    if (plan.status === 'done' || plan.status === 'dropped' || plan.status === 'doing')
        return plan.status;
    const start = plan.startAt === undefined ? undefined : Date.parse(plan.startAt);
    const end = plan.endAt === undefined ? undefined : Date.parse(plan.endAt);
    if (end !== undefined && Number.isFinite(end) && nowMs > end)
        return 'missed';
    if (start !== undefined && Number.isFinite(start) && nowMs < start)
        return 'future';
    if (plan.startAt !== undefined || plan.endAt !== undefined)
        return 'window';
    return 'open';
}
const PHASE_ORDER = {
    doing: 0,
    window: 1,
    missed: 2,
    future: 3,
    open: 4,
    done: 5,
    dropped: 6,
};
function planSortKey(plan) {
    return plan.startAt ?? plan.createdAt;
}
export function viewLifePlans(plans, nowMs) {
    const views = [];
    for (const plan of plans) {
        if (plan.status === 'done' || plan.status === 'dropped') {
            const ended = plan.endedAt === undefined ? Number.NaN : Date.parse(plan.endedAt);
            if (!Number.isFinite(ended) || nowMs - ended > PLAN_CLOSED_VISIBLE_MS)
                continue;
        }
        const phase = phaseOf(plan, nowMs);
        const end = plan.endAt === undefined ? undefined : Date.parse(plan.endAt);
        const overdue = plan.status === 'doing' && end !== undefined && Number.isFinite(end) && nowMs > end;
        views.push({
            ...plan,
            phase,
            ...(plan.endedAt === undefined ? {} : { closedAt: plan.endedAt }),
            ...(overdue ? { overdue: true } : {}),
        });
    }
    return views.sort((left, right) => {
        const byPhase = PHASE_ORDER[left.phase] - PHASE_ORDER[right.phase];
        if (byPhase !== 0)
            return byPhase;
        const byKey = planSortKey(left).localeCompare(planSortKey(right));
        if (byKey !== 0)
            return byKey;
        return Number(left.id.slice(1)) - Number(right.id.slice(1));
    });
}
function dayLabel(iso, nowMs) {
    const key = localDateKey(iso);
    if (key === '')
        return '';
    if (key === localDateKey(nowMs))
        return '今天';
    if (key === localDateKey(nowMs + 86_400_000))
        return '明天';
    return key.slice(5);
}
function shortDay(iso) {
    if (iso === undefined)
        return '';
    const key = localDateKey(iso);
    return key === '' ? '' : key.slice(5);
}
export function planWhenText(plan, nowMs) {
    if (plan.startAt !== undefined)
        return dayLabel(plan.startAt, nowMs);
    if (plan.endAt !== undefined)
        return dayLabel(plan.endAt, nowMs);
    return '';
}
function planLine(plan, nowMs) {
    const id = plan.id;
    const when = planWhenText(plan, nowMs);
    switch (plan.phase) {
        case 'future':
            return `打算${when === '' ? '' : `（${when}）`}：${plan.text}（${id}）`;
        case 'window': {
            const until = shortDay(plan.endAt);
            return `这段时间想做：${plan.text}（${id}${until === '' ? '' : `，到 ${until}`}）`;
        }
        case 'doing': {
            const began = shortDay(plan.startedAt);
            return `在做：${plan.text}（${id}${began === '' ? '' : `，${began} 开始`}）`;
        }
        case 'missed':
            return `本来想做（还没做）：${plan.text}（${id}）`;
        case 'done':
            return `刚做完：${plan.text}（${id}）`;
        case 'dropped':
            return `放弃了：${plan.text}（${id}）`;
        default:
            return `想做：${plan.text}（${id}）`;
    }
}
export function renderPlanLines(plansOrViews, nowMs) {
    const first = plansOrViews[0];
    const views = first !== undefined && 'phase' in first
        ? plansOrViews
        : viewLifePlans(plansOrViews, nowMs);
    const open = views.filter((plan) => plan.phase !== 'done' && plan.phase !== 'dropped');
    const closed = views.filter((plan) => plan.phase === 'done' || plan.phase === 'dropped');
    const recent = closed[0];
    const selected = recent === undefined
        ? open.slice(0, PLAN_PROMPT_MAX)
        : [...open.slice(0, PLAN_PROMPT_MAX - 1), recent];
    return selected.map((plan) => planLine(plan, nowMs).slice(0, 120));
}
