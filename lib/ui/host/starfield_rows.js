const SUBJECTIVE_LABELS = {
    mood: '心情',
    own: '手上的事',
    relation: '关系感',
    relations: '关系线',
    self: '自我',
    'self.why': '自我依据',
    thought: '自述',
    stance: '立场',
    'disposition.initiative': '主动',
    'disposition.warmth': '温暖',
    'disposition.curiosity': '好奇',
    'disposition.why': '倾向依据',
};
const MIND_LABELS = {
    thought: '念头',
    thread: '线索',
    stance: '看法',
    imagine: '联想',
};
const IMPRESSION_LABELS = {
    fact: '事实',
    pattern: '规律',
    behavior: '行为方式',
    habit: '习惯',
    schedule: '作息',
    preference: '偏好',
    dislike: '不喜欢',
    boundary: '边界',
    pending: '待办',
};
const OBJECTIVE_LABELS = {
    'action-taken': '已做',
    'message-observed': '收到',
    note: '备注',
};
const TODO_LABELS = {
    open: '挂着',
    expired: '过期',
    closed: '已办',
};
const SOURCE_LABELS = {
    attachment: '附件',
    url: '网页',
    text: '一段话',
    search: '搜索',
    local: '本地',
};
export const REASON_LABELS = {
    bootstrap: '初始',
    'manual:profile': '档案',
    'manual:mode': '模式',
    drift: '漂移',
    restore: '回档',
};
export function clip(text, max = 48) {
    const one = text.replace(/\s+/g, ' ').trim();
    return one.length > max ? `${one.slice(0, max - 1)}…` : one;
}
export function dayOf(at) {
    const d = new Date(at);
    if (Number.isNaN(d.getTime()))
        return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function ageBucket(at, now) {
    const d = new Date(at);
    if (Number.isNaN(d.getTime()))
        return '';
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const diff = Math.round((midnight - day) / 86_400_000);
    if (diff <= 0)
        return '今天';
    if (diff === 1)
        return '昨天';
    if (diff <= 30)
        return `${diff} 天前`;
    return '更早';
}
export function safe(degraded, label, fn, fallback) {
    try {
        return fn();
    }
    catch {
        degraded.push(label);
        return fallback;
    }
}
export function rankStars(stars, presorted = false) {
    const timed = presorted
        ? stars.slice()
        : stars.slice().sort((a, b) => (b.at || '').localeCompare(a.at || ''));
    timed.forEach((s, i) => { s.rank = i; });
    const groups = new Map();
    for (const s of timed) {
        const key = s.theme || '';
        if (!groups.has(key))
            groups.set(key, []);
        groups.get(key).push(s);
    }
    const ordered = Array.from(groups.entries()).sort((a, b) => (b[1][0]?.at || '').localeCompare(a[1][0]?.at || ''));
    let n = 0;
    let more = true;
    while (more) {
        more = false;
        for (const [, list] of ordered) {
            const s = list.shift();
            if (s) {
                s.trank = n++;
                more = true;
            }
        }
    }
    return timed;
}
export function makePlanet(id, name, stars, total, presorted = false) {
    if (!stars.length)
        return undefined;
    return { id, name, total: Math.max(total, stars.length), stars: rankStars(stars, presorted) };
}
export function makeGalaxy(id, name, planets) {
    const kept = planets.filter((p) => Boolean(p && p.stars.length));
    return kept.length ? { id, name, planets: kept } : undefined;
}
export function galaxyList(items) {
    return items.filter((g) => Boolean(g));
}
export function moonList(...items) {
    return items.filter((s) => Boolean(s && s.trim())).slice(0, 8).map((s) => clip(s, 28));
}
export function starDraft(id, name, source, at, weight, extra = {}) {
    return {
        id,
        name: clip(name, 56),
        source,
        date: dayOf(at),
        at,
        weight: Math.max(0, Math.min(1, weight)),
        ...extra,
    };
}
export function eventStars(events, now) {
    const sorted = events.slice().sort((a, b) => (b.at || '').localeCompare(a.at || '')).slice(0, 48);
    return sorted.map((e) => starDraft(`e:${e.id}`, e.title || e.what || '事件', '事件', e.at, e.weight ?? 0.6, {
        theme: e.entities?.[0] || '未归类',
        bucket: ageBucket(e.at, now),
        note: e.stance ? `态度 · ${clip(e.stance, 28)}` : '',
        moons: moonList(...(e.entities || []).slice(0, 4), e.what ? clip(e.what, 24) : '', e.stance ? `态度 · ${clip(e.stance, 18)}` : '', e.turns ? `${e.turns} 轮` : '', e.source ? `来源 · ${e.source}` : ''),
        links: (e.entities || []).slice(0, 2).map((x) => `entity:${x}`),
    }));
}
export function chatStars(page, now) {
    return page.slice().sort((a, b) => (b.at || '').localeCompare(a.at || '')).slice(0, 48).map((m) => {
        const her = m.role === 'persona';
        const chars = m.text.replace(/\s+/g, ' ').trim().length;
        return starDraft(`c:${m.id}`, m.text || '（空）', her ? '人格说的' : '你说的', m.at, 0.5, {
            theme: her ? '人格说的' : '你说的',
            bucket: ageBucket(m.at, now),
            note: m.src === 'wake' ? '自主开口' : '',
            moons: moonList(her ? '人格' : '你', m.src === 'wake' ? '自主开口' : '对话回合', `${chars} 字`, m.attachments?.length ? `${m.attachments.length} 个附件` : ''),
            links: m.attachments?.length ? [`attachment:${m.attachments.length}`] : [],
        });
    });
}
export function objectiveStars(rows, now) {
    return rows.slice().sort((a, b) => (b.at || '').localeCompare(a.at || '')).slice(0, 48).map((r) => starDraft(`o:${r.id}`, r.text || '（空）', OBJECTIVE_LABELS[r.kind] || '行动', r.at, 0.55, {
        theme: OBJECTIVE_LABELS[r.kind] || r.kind,
        bucket: ageBucket(r.at, now),
        moons: moonList(OBJECTIVE_LABELS[r.kind] || r.kind, `来源 · ${r.source}`, `${r.text.length} 字`),
    }));
}
export function reasoningStars(rows, now) {
    return rows.slice().sort((a, b) => (b.at || '').localeCompare(a.at || '')).slice(0, 48).map((r) => starDraft(`r:${r.id}`, r.text || '（空）', '思维链', r.at, 0.6, {
        bucket: ageBucket(r.at, now),
        note: r.said ? `说出口 · ${clip(r.said, 30)}` : '',
        moons: moonList(r.trigger ? `触发 · ${r.trigger}` : '', r.said ? `说出口 · ${clip(r.said, 18)}` : '', `${r.text.replace(/\s+/g, ' ').trim().length} 字`),
    }));
}
export function diaryStars(entries, now) {
    return entries.slice().sort((a, b) => (b.at || b.date).localeCompare(a.at || a.date)).slice(0, 32).map((d) => {
        const text = d.text.replace(/\s+/g, ' ').trim();
        const s = d.sources || { mind: 0, events: 0, learn: 0, chat: 0 };
        return starDraft(`diary:${d.id}`, d.title || `${d.date} 的日记`, '日记', d.at || `${d.date}T00:00:00`, 0.8, {
            theme: d.date.slice(0, 7),
            bucket: ageBucket(d.at || `${d.date}T00:00:00`, now),
            note: clip(text, 52) || `${d.date} 的日记`,
            moons: moonList(d.date, `${text.length} 字`, `素材 · 对话${s.chat} 事件${s.events} 念头${s.mind} 学问${s.learn}`, d.model ? `模型 ${d.model}` : ''),
        });
    });
}
export function knowledgePlanets(entries, now) {
    if (!entries.length)
        return [];
    const groups = new Map();
    for (const entry of entries) {
        const kind = entry.source?.kind || 'text';
        if (!groups.has(kind))
            groups.set(kind, []);
        groups.get(kind).push(entry);
    }
    return Array.from(groups.entries()).map(([kind, list]) => {
        const stars = list.slice().sort((a, b) => (b.at || '').localeCompare(a.at || '')).slice(0, 32).map((entry) => starDraft(`k:${entry.id}`, entry.title || '（无标题）', '学问', entry.at, 0.75, {
            theme: entry.tags[0] || SOURCE_LABELS[kind] || kind,
            bucket: ageBucket(entry.at, now),
            note: entry.insight ? `心得 · ${clip(entry.insight, 34)}` : entry.usage ? `用法 · ${clip(entry.usage, 34)}` : clip(entry.content, 40),
            moons: moonList(SOURCE_LABELS[kind] || kind, entry.source?.name, entry.tags.slice(0, 3).join(' / '), `${entry.content.replace(/\s+/g, ' ').trim().length} 字`),
        }));
        return makePlanet(`p-know-${kind}`, SOURCE_LABELS[kind] || kind, stars, list.length);
    });
}
export function stateStars(keys, now) {
    return keys.slice().sort((a, b) => (b.at || '').localeCompare(a.at || '')).map((item) => {
        const label = SUBJECTIVE_LABELS[item.key] || item.key;
        return starDraft(`s:${item.key}:current`, `${label} · ${clip(item.value || '（已收掉）', 34)}`, '状态', item.at || now.toISOString(), 0.5, {
            theme: label,
            bucket: ageBucket(item.at, now),
            moons: moonList(item.value ? `当前值 · ${clip(item.value, 18)}` : '已收掉', item.confidence === undefined ? '' : `置信 ${Math.round(item.confidence * 100)}%`, item.version === undefined ? '' : `版本 v${item.version}`, ageBucket(item.at, now)),
        });
    });
}
export function mindStars(memory) {
    if (!memory)
        return [];
    return Object.keys(MIND_LABELS).map((kind) => {
        const entries = memory.mind.filter((m) => m.kind === kind);
        if (!entries.length)
            return undefined;
        const live = entries.filter((m) => !m.settled && !m.supersededBy).sort((a, b) => (b.lastAt || '').localeCompare(a.lastAt || ''));
        const archived = entries.filter((m) => m.settled || m.supersededBy).sort((a, b) => (b.lastAt || '').localeCompare(a.lastAt || ''));
        const ordered = [...live, ...archived].slice(0, 32);
        const stars = ordered.map((m) => starDraft(`m:${m.id}`, m.text || '（空）', '念头', m.lastAt, m.heat === 'hot' ? 1 : m.heat === 'warm' ? 0.7 : 0.4, {
            note: m.settled ? '已沉底' : m.supersededBy ? '已被替代' : m.heat === 'hot' ? '热' : m.heat === 'warm' ? '温' : '冷',
            moons: moonList(MIND_LABELS[kind] || kind, m.heat === 'hot' ? '热' : m.heat === 'warm' ? '温' : '冷', m.why ? `因为：${clip(m.why, 16)}` : '', `被想起 ${m.hits} 次`, m.settled ? '已沉底' : m.supersededBy ? '已被替代' : '仍在心上'),
        }));
        return makePlanet(`p-mind-${kind}`, MIND_LABELS[kind] || kind, stars, entries.length, true);
    });
}
export function impressionStars(card) {
    if (!card)
        return [];
    const impressions = card.impressions.slice().sort((a, b) => (b.lastAt || '').localeCompare(a.lastAt || '')).slice(0, 48);
    const impressionPlanet = makePlanet('p-impressions', '印象', impressions.map((i) => starDraft(`i:${i.id}`, i.text || '（空）', '印象', i.lastAt, (i.weight ?? 3) / 5, {
        theme: IMPRESSION_LABELS[i.kind] || i.kind,
        note: i.closed ? '已结案' : i.supersededBy ? '已被替代' : i.forgottenAt ? '已淡忘' : '',
        moons: moonList(IMPRESSION_LABELS[i.kind] || i.kind, `权重 ${i.weight ?? 3}/5`, i.hits ? `确认 ${i.hits} 次` : '', i.basedOn?.length ? `依据 ${i.basedOn.length} 条` : '', i.closed ? '已结案' : i.supersededBy ? '已被替代' : i.forgottenAt ? '已淡忘，不再据此行动' : '仍在观察'),
        links: (i.basedOn || []).slice(0, 3).map((id) => `e:${id}`),
    })), card.impressions.length);
    const terms = card.terms.slice().sort((a, b) => (b.lastAt || '').localeCompare(a.lastAt || '')).slice(0, 32);
    const termPlanet = makePlanet('p-terms', '称呼', terms.map((t) => starDraft(`t:${t.id}`, t.text || '（空）', '称呼', t.lastAt, 0.6, {
        theme: t.supersededBy ? '已取消' : '在用',
        note: t.supersededBy ? '已取消' : '在用',
        moons: moonList(t.supersededBy ? '已取消' : '在用', `叫过 ${t.hits} 次`, t.basedOn?.length ? `依据 ${t.basedOn.length} 条` : '', t.why ? `因为：${clip(t.why, 18)}` : ''),
        links: (t.basedOn || []).slice(0, 3).map((id) => `e:${id}`),
    })), card.terms.length);
    return [impressionPlanet, termPlanet];
}
export function relationStars(relation) {
    if (!relation)
        return [];
    const at = relation.at || '';
    const rows = [
        ['熟悉', relation.familiarity, '从事件里算出来的'],
        ['亲近', relation.closeness, '想不想主动靠近'],
        ['信任', relation.trust, '信不信他说的话'],
        ['张力', relation.tension, '有没有没解开的冲突'],
    ];
    return rankStars(rows.map(([name, value, why]) => starDraft(`rel:${name}`, `${name} · ${value.toFixed(2)}`, '关系', at, Math.max(0, Math.min(1, value)), {
        theme: name,
        note: relation.stage ? `阶段 · ${relation.stage}` : '',
        moons: moonList(relation.stage, why, `数值 ${value.toFixed(2)}`),
    })), true);
}
export function todoStars(memory) {
    if (!memory)
        return [];
    const stars = [];
    for (const t of memory.todos.slice(0, 20)) {
        stars.push(starDraft(`td:${t.id}`, t.text || '（空）', '待办', t.lastAt, t.weight ?? 0.6, {
            theme: TODO_LABELS[t.state] || t.state,
            note: TODO_LABELS[t.state] || t.state,
            moons: moonList(TODO_LABELS[t.state] || t.state, t.dueAt ? `约在 ${dayOf(t.dueAt)}` : '', t.why ? `因为：${clip(t.why, 18)}` : '', `重量 ${(t.weight ?? 0.6).toFixed(2)}`),
        }));
    }
    for (const d of memory.drafts.slice(0, 12)) {
        stars.push(starDraft(`dr:${d.id}`, d.text || '（空）', '待点头', d.at, 0.4, {
            theme: d.askedAt ? '问过' : '待问',
            note: d.askedAt ? '问过，等他点头' : '还没问',
            moons: moonList(d.askedAt ? '问过' : '待问', d.dueAt ? `约在 ${dayOf(d.dueAt)}` : '', d.quote ? `原话：${clip(d.quote, 18)}` : '', '等点头'),
        }));
    }
    return rankStars(stars, true);
}
