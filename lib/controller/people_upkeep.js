import { pronounOf } from '../core/gender.js';
import { block } from '../llm/prompt_blocks.js';
import { activeImpressions, MAX_IMPRESSIONS } from '../memory/people_belief.js';
import { extractCloses, extractImpressions } from './consolidation_parse.js';
const DAY_MS = 24 * 60 * 60 * 1000;
const FULL_RATIO = 0.8;
const FULL_COOLDOWN_MS = 7 * DAY_MS;
const NORMAL_COOLDOWN_MS = 30 * DAY_MS;
const FAIL_RETRY_MS = 6 * 60 * 60_000;
const SYSTEM = [
    '我在整理我记下的、对一个人的判断。下面每一条都带编号。',
    '只做三件事：',
    '1) 把意思几乎重复的两条并成一条：新条用更准的说法，旧条编号填进 closes；',
    '2) 把明显过时的条目（早该办完的、对方早就不提的）填进 closes；',
    '3) 把互相矛盾里过时的那条填进 closes。',
    '不要新增没记过的事，不要因为「都是同一类」就合并——「爱喝冰的」和「不吃香菜」是两条。',
    '宁可不并，也不要并错；拿不准就两个数组都空着。',
    '输出 JSON：{"people":{"impressions":[...最多3条...],"closes":[编号...]}}；',
    'impressions 每条写 kind/text/why/weight；合并条要用旧条的依据，不要编新依据。',
].join('\n');
function markKey(who) {
    return `ledger:people-upkeep:${who}`;
}
function pooled(cardImpressions) {
    return activeImpressions(cardImpressions).filter((item) => item.supersededBy === undefined && item.kind !== 'pending');
}
export function createPeopleUpkeep(deps) {
    const now = deps.now ?? (() => Date.now());
    let running = false;
    const readMark = (who) => {
        const raw = deps.ledger.read(markKey(who));
        if (typeof raw !== 'object' || raw === null)
            return undefined;
        const row = raw;
        return typeof row['at'] === 'string' ? { at: row['at'], ok: row['ok'] === true, ...(typeof row['merged'] === 'number' ? { merged: row['merged'] } : {}) } : undefined;
    };
    const writeMark = (who, mark) => {
        deps.ledger.update(markKey(who), () => mark);
    };
    const due = (who, impressions, firstSeen) => {
        const open = pooled(impressions);
        if (open.length === 0)
            return false;
        const mark = readMark(who);
        const markMs = mark === undefined ? Number.NaN : Date.parse(mark.at);
        if (Number.isFinite(markMs)) {
            if (mark?.ok === false)
                return now() - markMs >= FAIL_RETRY_MS;
            const full = open.length >= Math.floor(MAX_IMPRESSIONS * FULL_RATIO);
            return now() - markMs >= (full ? FULL_COOLDOWN_MS : NORMAL_COOLDOWN_MS);
        }
        const base = Date.parse(firstSeen);
        return !Number.isFinite(base) || now() - base >= NORMAL_COOLDOWN_MS;
    };
    const list = (open) => open.map((item, index) => `#${index + 1} [${item.kind}] ${item.text}（依据：${item.why}；权重 ${item.weight}；确认过 ${item.hits} 次）`).join('\n');
    const collect = async (blocks, known) => {
        const started = Date.now();
        if (!deps.infer.available('upkeep'))
            return { raw: '', ms: 0 };
        let raw = '';
        try {
            const result = await deps.infer.run({
                purpose: 'upkeep',
                systemBlocks: [block('upkeep.system', SYSTEM)],
                blocks,
                temperature: 0.2,
            });
            if (!result.ok)
                return { raw: '', ms: Date.now() - started };
            raw = result.text;
            return { impressions: extractImpressions(raw), closes: extractCloses(raw, known), raw, ms: Date.now() - started };
        }
        catch {
            return { raw, ms: Date.now() - started };
        }
    };
    return {
        busy: () => running,
        async maybeRun() {
            if (running)
                return;
            if (!deps.enabled() || !deps.canRun())
                return;
            if (!deps.infer.available('upkeep'))
                return;
            const cards = deps.people.cards();
            for (const card of cards) {
                if (!due(card.who, card.impressions, card.firstSeen))
                    continue;
                const open = pooled(card.impressions);
                const known = open.map((item) => ({ id: item.id, text: item.text }));
                const blocks = [
                    block('upkeep.people', `【这个人】${card.owner ? pronounOf(card.gender) : card.name === '' ? '一个我认得的人' : card.name}${card.role === '' ? '' : `（${card.role}）`}`),
                    block('upkeep.items', `【我记下的判断】\n${list(open)}`),
                    block('upkeep.prompt', '按 system 的合同整理这一张卡；没有可并/可沉的就给我空数组。'),
                ];
                running = true;
                try {
                    const result = await collect(blocks, known);
                    const impressions = result.impressions ?? [];
                    const closes = result.closes ?? [];
                    if (result.impressions === undefined && result.closes === undefined) {
                        writeMark(card.who, { at: new Date(now()).toISOString(), ok: false });
                        deps.note(`upkeep:skipped:${card.who}:unparseable`);
                        return;
                    }
                    const merged = impressions.length + closes.length;
                    if (merged > 0) {
                        const notes = deps.people.apply({ who: card.who, impressions, closes, terms: [], basedOn: [] });
                        deps.note(...notes, ...(notes.length === 0 ? [`upkeep:${card.who}:merged:${merged}`] : []));
                    }
                    writeMark(card.who, { at: new Date(now()).toISOString(), ok: true, merged });
                    return;
                }
                finally {
                    running = false;
                }
            }
        },
    };
}
