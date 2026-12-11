import { V6_CATALOG } from '../../memory/persona_catalog_v6.js';
import { chatStars, clip, dayOf, diaryStars, eventStars, galaxyList, impressionStars, knowledgePlanets, makeGalaxy, makePlanet, mindStars, moonList, objectiveStars, reasoningStars, relationStars, safe, starDraft, stateStars, todoStars, REASON_LABELS, } from './starfield_rows.js';
const LABELS = {
    identity: new Map(V6_CATALOG.identity.map((entry) => [entry.id, entry.label])),
    personality: new Map(V6_CATALOG.personality.map((entry) => [entry.id, entry.label])),
    traits: new Map(V6_CATALOG.traits.map((entry) => [entry.id, entry.label])),
    voice: new Map(V6_CATALOG.voice.map((entry) => [entry.id, entry.label])),
    accent: new Map(V6_CATALOG.accent.map((entry) => [entry.id, entry.label])),
    stance: new Map(V6_CATALOG.stance.map((entry) => [entry.id, entry.label])),
    quirks: new Map(V6_CATALOG.quirks.map((entry) => [entry.id, entry.label])),
    typing: new Map(V6_CATALOG.typing.map((entry) => [entry.id, entry.label])),
    blind: new Map(V6_CATALOG.blind.map((entry) => [entry.id, entry.label])),
    relation: new Map(V6_CATALOG.relation.map((entry) => [entry.id, entry.label])),
    value: new Map(V6_CATALOG.values.map((entry) => [entry.id, entry.label])),
};
function presetLabel(axis, id) {
    return id === null ? '' : LABELS[axis].get(id) ?? id;
}
const yieldLoop = () => new Promise((resolve) => { setImmediate(resolve); });
export async function starfieldView(deps, now = new Date()) {
    const degraded = [];
    const cold = safe(degraded, '数据库统计', () => deps.dbCold?.(), undefined);
    await yieldLoop();
    const memory = safe(degraded, '记忆快照', () => deps.memory(0, 0), undefined);
    await yieldLoop();
    const profile = safe(degraded, '人格档案', () => deps.persona.profile(), undefined);
    const core = safe(degraded, '宪法与立场', () => deps.persona.core(), undefined);
    const view = safe(degraded, '人格版本', () => deps.persona.view(), undefined);
    await yieldLoop();
    const events = safe(degraded, '事件', () => deps.people.all(), []);
    const card = safe(degraded, '人物卡', () => deps.people.ownerCard(), undefined);
    await yieldLoop();
    const chat = safe(degraded, '对话', () => deps.chat.page({ limit: 64 }).messages, []);
    await yieldLoop();
    const objective = safe(degraded, '行动', () => deps.objective.readPage(0, 64), []);
    await yieldLoop();
    const reasoning = safe(degraded, '思维链', () => deps.reasoning?.rows({ limit: 64 }) ?? [], []);
    const files = safe(degraded, '附件', () => deps.files.list(), []);
    const knowledge = safe(degraded, '学问', () => deps.learn.list(64), []);
    await yieldLoop();
    const kindCount = (kind) => (cold?.kinds ?? []).find((k) => k.kind === kind)?.count ?? 0;
    const latestAt = (view?.history ?? []).map((h) => h.at).filter(Boolean).sort().pop() || now.toISOString();
    const versions = (view?.history ?? []).slice().sort((a, b) => b.version - a.version).slice(0, 32);
    const growth = (view?.growth ?? []).slice().sort((a, b) => (b.appliedAt || '').localeCompare(a.appliedAt || '')).slice(0, 24);
    const disposition = view?.disposition;
    const personaPlanets = [];
    if (profile) {
        const selected = profile.selections ?? { identity: null, relation: null, stance: null, personality: null, traits: [], voice: null, accent: null, quirks: [], typing: { emoji: null, particle: [], punct: null, message: null, action: null }, value: null, blind: null };
        const composition = [
            presetLabel('identity', selected.identity),
            presetLabel('relation', selected.relation),
            presetLabel('stance', selected.stance),
            presetLabel('personality', selected.personality),
            ...selected.traits.map((id) => presetLabel('traits', id)),
            presetLabel('voice', selected.voice),
            presetLabel('accent', selected.accent),
            ...selected.quirks.map((id) => presetLabel('quirks', id)),
            ...Object.values(selected.typing ?? {}).flatMap((id) => Array.isArray(id) ? id : [id]).map((id) => presetLabel('typing', id)),
            presetLabel('value', selected.value),
            presetLabel('blind', selected.blind),
        ].filter((label) => label !== '');
        const fields = [
            ['名字', profile.name],
            ['性别', profile.gender === 'female' ? '女' : profile.gender === 'male' ? '男' : ''],
            ['年龄', profile.age === null ? '' : String(profile.age)],
            ['组合', composition.join('、')],
            ['必须', profile.must],
            ['禁止', profile.forbid],
        ];
        const stars = fields.filter(([, v]) => v && v.trim()).map(([k, v]) => starDraft(`profile:${k}`, `${k} · ${clip(v, 40)}`, '档案', latestAt, 0.8, {
            note: '锁定区',
            moons: moonList('档案字段', k, composition.length ? `组合 ${composition.length} 样` : '', '锁定区'),
        }));
        personaPlanets.push(makePlanet('p-profile', '档案', stars, stars.length, true));
    }
    if (core) {
        const stars = (core.law?.rules ?? []).map((r) => starDraft(`law:${r.id}`, `宪法 · ${clip(r.text, 44)}`, '宪法', latestAt, 1, {
            note: r.id,
            moons: moonList('不可漂移', '规则', r.id, '宪法层'),
        }));
        if (core.stance) {
            stars.unshift(starDraft('st:stance', `立场 · ${clip(core.stance, 44)}`, '立场', latestAt, 1, {
                note: '锁定区',
                moons: moonList('不可漂移', '行为顺序', '宪法层'),
            }));
        }
        personaPlanets.push(makePlanet('p-law', '宪法·立场', stars, stars.length, true));
    }
    if (disposition) {
        const at = disposition.at || latestAt;
        const values = [
            ['主动', disposition.initiative, '想不想先开口'],
            ['温暖', disposition.warmth, '靠近时的温度'],
            ['好奇', disposition.curiosity, '想问多少'],
        ];
        const stars = values.map(([name, value, why]) => starDraft(`d:${name}`, `${name} · ${value.toFixed(2)}`, '此刻', at, Math.max(0, Math.min(1, value)), {
            note: '会回落，会反复',
            moons: moonList(`数值 ${value.toFixed(2)}`, why, '当前倾向', dayOf(at)),
        }));
        if (disposition.why) {
            stars.push(starDraft('d:why', `依据 · ${clip(disposition.why, 40)}`, '此刻', at, 0.5, {
                moons: moonList('最近一次自评', dayOf(at), '当前倾向'),
            }));
        }
        personaPlanets.push(makePlanet('p-now', '此刻', stars, stars.length, true));
    }
    if (versions.length) {
        const stars = versions.map((h) => starDraft(`v:${h.version}`, `版本 ${h.version} · ${REASON_LABELS[h.reason] || h.reason || '变更'}`, '版本', h.at, 0.7, {
            theme: REASON_LABELS[h.reason] || h.reason || '变更',
            note: h.note,
            moons: moonList(REASON_LABELS[h.reason] || h.reason, `包 ${h.packageVersion}`, `版本 v${h.version}`, h.note),
        }));
        personaPlanets.push(makePlanet('p-versions', '版本', stars, view?.history?.length ?? stars.length, true));
    }
    if (growth.length) {
        const stars = growth.map((g) => starDraft(`g:${g.text}`, `成长 · ${clip(g.text, 40)}`, '成长', g.appliedAt, 0.8, {
            note: g.firstAt ? `第一次提出 ${dayOf(g.firstAt)}` : '',
            moons: moonList('长出来的', g.why ? `因为：${clip(g.why, 18)}` : '', g.firstAt ? `首次 ${dayOf(g.firstAt)}` : '', '已应用'),
        }));
        personaPlanets.push(makePlanet('p-growth', '成长', stars, view?.growth?.length ?? stars.length, true));
    }
    const memoryPlanets = [];
    if (events.length) {
        memoryPlanets.push(makePlanet('p-events', '事件', eventStars(events, now), kindCount('event') || events.length));
    }
    if (memory?.subjectiveCurrent?.length) {
        memoryPlanets.push(makePlanet('p-state', '状态', stateStars(memory.subjectiveCurrent, now), kindCount('subjective') || memory.subjective || 0));
    }
    if (chat.length) {
        memoryPlanets.push(makePlanet('p-chat', '对话', chatStars(chat, now), kindCount('chat') || memory?.recentTotal || chat.length));
    }
    if (objective.length) {
        memoryPlanets.push(makePlanet('p-objective', '行动', objectiveStars(objective, now), kindCount('objective') || memory?.objective || objective.length));
    }
    if (reasoning.length) {
        memoryPlanets.push(makePlanet('p-reasoning', '思维链', reasoningStars(reasoning, now), kindCount('reasoning') || reasoning.length));
    }
    if (files.length) {
        const rows = files.slice().sort((a, b) => (b.at || '').localeCompare(a.at || '')).slice(0, 24);
        const stars = rows.map((f) => starDraft(`f:${f.id}`, f.caption || f.name, '附件', f.at, 0.5, {
            note: f.mime,
            moons: moonList(f.mime, `${Math.round(f.bytes / 1024)} KB`, f.path, '附件'),
        }));
        memoryPlanets.push(makePlanet('p-files', '附件', stars, kindCount('file') || files.length));
    }
    const diary = memory?.diary ?? [];
    if (diary.length) {
        const stars = diaryStars(diary, now);
        memoryPlanets.push(makePlanet('p-diary', '日记', stars, memory?.diaryTotal || diary.length));
    }
    const mindPlanets = mindStars(memory);
    const peoplePlanets = impressionStars(card);
    if (card?.relation) {
        const relationPlanet = makePlanet('p-relation', '关系', relationStars(card.relation), 4, true);
        if (relationPlanet)
            peoplePlanets.push(relationPlanet);
    }
    const todos = todoStars(memory);
    if (todos.length)
        peoplePlanets.push(makePlanet('p-todos', '待办', todos, (memory?.todos.length ?? 0) + (memory?.drafts.length ?? 0), true));
    const knownRecords = kindCount('chat') + kindCount('objective') + kindCount('subjective') +
        kindCount('event') + kindCount('reasoning') + kindCount('file');
    const recordTotal = cold?.records ?? Math.max(knownRecords, chat.length + objective.length + reasoning.length + events.length);
    const totals = {
        records: recordTotal,
        chat: kindCount('chat') || memory?.recentTotal || chat.length,
        objective: kindCount('objective') || memory?.objective || objective.length,
        subjective: kindCount('subjective') || memory?.subjective || 0,
        event: kindCount('event') || events.length,
        reasoning: kindCount('reasoning') || reasoning.length,
        mind: memory?.mind.length ?? 0,
        impressions: card?.impressions.length ?? 0,
        terms: card?.terms.length ?? 0,
        versions: view?.history?.length ?? 0,
        growth: view?.growth?.length ?? 0,
        files: kindCount('file') || files.length,
        diary: memory?.diaryTotal ?? diary.length,
        knowledge: kindCount('learn') || knowledge.length,
        todos: memory?.todos.length ?? 0,
        drafts: memory?.drafts.length ?? 0,
    };
    const galaxies = galaxyList([
        makeGalaxy('g-persona', '人格', personaPlanets),
        makeGalaxy('g-memory', '记忆', memoryPlanets),
        makeGalaxy('g-mind', '念头', mindPlanets),
        makeGalaxy('g-people', '关系', peoplePlanets),
        makeGalaxy('g-knowledge', '学问', knowledgePlanets(knowledge, now)),
    ]);
    return {
        generatedAt: now.toISOString(),
        totals,
        galaxies,
        empty: galaxies.length === 0,
        degraded: Array.from(new Set(degraded)),
    };
}
