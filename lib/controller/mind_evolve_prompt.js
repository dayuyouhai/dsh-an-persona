import { localDay } from '../core/time.js';
import { cleanQuestions } from '../memory/mind_evolve.js';
const KIND_LABELS = { thought: '念头', thread: '线索', stance: '立场', imagine: '想象' };
const MATERIAL_LIMIT = 12;
const SYSTEM = [
    '你是她自己的念头整理，不是日记，也不是替她说话。',
    '你手里是她的同一件事的几条念头；你只决定怎么处理这一簇，输出一个 JSON。',
    '原文永远保留，你写的新句子要么是从这些念头里长出来的下一条，要么是把它们收拢成一条线索或立场。',
    '不许编造材料里没有的事实；不许只把原文换几个字当新内容；拿不准就 rest。',
    '立场必须有反例：写不出最可能推翻它的一条事实，就不许给 stance。',
    '线索必须留下还没回答的问题：没有问题的线索，学问线就不知道下一轮去查什么。',
].join('\n');
const PROMPT = [
    '把这一簇念头当成她反复想起的同一件事。四选一，只选一个：',
    '- derive：从其中一条或几条长出一条新的念头（还是惦记、半成形的），写进 text；',
    '- converge：几条其实在说同一件事的深处 —— 还没定形的，收成一条线索 kind="thread"，并用 questions 给出 1–2 个还没回答的具体问题（每问 ≤80 字）；已经很定、像她愿意认下的看法，收成一条立场 kind="stance"，并用 counter 写出最可能推翻它的一条事实或反例（≥10 字，不许写「暂无」）；',
    '- settle：她想通了或不再想了，note 写一句为什么可以放下；',
    '- rest：现在还不到长出新东西的时候，什么都不动。',
    '门槛是"真的长出了新意思"，不是"次数够了就必须产出"。同一条意思不拆成两条。',
    '只输出 JSON：{"action":"...","kind":"...","text":"...","why":"...","counter":"...","questions":["..."],"note":"..."}',
].join('\n');
export function buildMindEvolvePrompt(cluster, now) {
    const shown = cluster.entries.slice(0, MATERIAL_LIMIT);
    const indexOf = new Map(shown.map((entry, index) => [entry.id, index + 1]));
    const lines = [
        `这一簇从 ${localDay(cluster.firstAt, now)} 开始，独立出现 ${cluster.independentHits} 次，共 ${cluster.entries.length} 条。`,
    ];
    for (const [index, entry] of shown.entries()) {
        const parent = entry.derivedFrom === undefined ? undefined : indexOf.get(entry.derivedFrom);
        const origin = entry.derivedFrom === undefined ? '' : `，由第 ${parent ?? '?'} 条想到`;
        const why = entry.why === '' ? '' : ` —— 当时为什么：${entry.why}`;
        const counter = entry.counter === undefined ? '' : `（反例：${entry.counter}）`;
        lines.push(`[${index + 1}]（${KIND_LABELS[entry.kind]}，${localDay(entry.firstAt, now)}，想过 ${entry.hits} 次${origin}）${entry.text}${why}${counter}`);
    }
    if (cluster.entries.length > MATERIAL_LIMIT)
        lines.push('（更早的略）');
    return { system: SYSTEM, material: lines.join('\n'), prompt: PROMPT };
}
function textField(value) {
    return typeof value === 'string' ? value : '';
}
function optionalFields(obj, maxQuestions) {
    const counter = textField(obj['counter']).trim().slice(0, 160);
    const questions = cleanQuestions(obj['questions']).slice(0, maxQuestions);
    return {
        ...(counter === '' ? {} : { counter }),
        ...(questions.length === 0 ? {} : { questions }),
    };
}
export function parseMindEvolveOutput(raw, cluster) {
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start < 0 || end <= start)
        return { ok: false, reason: 'not-json' };
    let data;
    try {
        data = JSON.parse(raw.slice(start, end + 1));
    }
    catch {
        return { ok: false, reason: 'not-json' };
    }
    if (typeof data !== 'object' || data === null || Array.isArray(data))
        return { ok: false, reason: 'bad-fields' };
    const obj = data;
    const action = obj['action'];
    if (action !== 'derive' && action !== 'converge' && action !== 'settle' && action !== 'rest') {
        return { ok: false, reason: 'bad-action' };
    }
    if (action === 'rest')
        return { ok: true, move: { move: 'rest' } };
    if (action === 'settle') {
        return { ok: true, move: { move: 'settle', note: textField(obj['note']).trim().slice(0, 60) } };
    }
    const text = textField(obj['text']).trim();
    if (text === '')
        return { ok: false, reason: 'bad-fields' };
    if (action === 'derive') {
        const kind = obj['kind'];
        if (kind !== undefined && kind !== null && kind !== '' && kind !== 'thought')
            return { ok: false, reason: 'bad-fields' };
        const why = textField(obj['why']).trim();
        return {
            ok: true,
            move: { move: 'derive', text, ...(why === '' ? {} : { why }), ...optionalFields(obj, 1) },
        };
    }
    const expected = cluster.threadFirstAt !== undefined ? 'stance' : 'thread';
    if (obj['kind'] !== expected)
        return { ok: false, reason: 'bad-fields' };
    const why = textField(obj['why']).trim();
    if (why === '')
        return { ok: false, reason: 'bad-fields' };
    return {
        ok: true,
        move: { move: 'converge', text, kind: expected, why, ...optionalFields(obj, 2) },
    };
}
