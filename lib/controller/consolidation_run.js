import { block } from '../llm/prompt_blocks.js';
import { DEFAULT_WHO } from '../memory/events.js';
import { quoteInTexts } from '../memory/people_todo.js';
import { consolidationSystem } from './consolidation_prompt.js';
import { runConsolidationModel } from './consolidation_model.js';
import { collectDislikes, collectReviewedFacts, collectSelfFacts, groundImpressions } from './consolidation_facts.js';
import { buildGrowthBlock, buildSelfRefBlock, buildSelfTermBlock, buildTermBlock } from './consolidation_undo.js';
import { extractCloses, extractCommitments, extractConfirmed, extractDisposition, extractFacts, extractAdopts, extractGrowCloses, extractImpressions, extractObserve, extractOwn, extractOwnSettled, extractPrefer, extractRelation, extractSelfRefCloses, extractSelfRefs, extractSelfTermCloses, extractSelfTerms, extractSelfFacts, extractTermCloses, extractTerms, } from './consolidation_parse.js';
export function renderScript(turns, marks, ta) {
    const turnEnds = [];
    const lines = [];
    let turn = 0;
    let cursor = 0;
    for (const entry of turns) {
        const at = typeof entry.at === 'string' ? entry.at : '';
        if (entry.role === 'user') {
            turn += 1;
            turnEnds.push(at);
            lines.push(`第${turn}轮 ${ta}：${entry.text}`);
        }
        else {
            lines.push(`我：${entry.text}`);
            if (turn > 0 && at !== '')
                turnEnds[turn - 1] = at;
        }
        while (cursor < marks.length && at !== '') {
            const mark = marks[cursor];
            if (mark === undefined || mark.at > at)
                break;
            lines.push(`〔我标过：${mark.title}〕`);
            cursor += 1;
        }
    }
    for (; cursor < marks.length; cursor += 1) {
        const mark = marks[cursor];
        if (mark !== undefined)
            lines.push(`〔我标过：${mark.title}〕`);
    }
    return { text: lines.join('\n'), turnEnds };
}
export async function consolidateRounds(deps) {
    if (deps.turns.length === 0)
        return { reason: 'empty-batch', failure: 'empty-batch', terms: [], selfTerms: [], selfRefs: [] };
    const ta = deps.counterpartPronoun ?? 'Ta';
    const marks = deps.marks ?? [];
    const view = renderScript(deps.turns, marks, ta);
    const observations = deps.observations?.() ?? [];
    const observationBlock = observations.length === 0
        ? ''
        : `\n\n【我已经记下的、还没定的侧面（认不认由我，不认就留空，不用每条都表态）】\n${observations
            .map((item, index) => `#${index + 1} ${item.text}`)
            .join('\n')}\n如果某一侧确实是现在的我，把编号填进 growth.adopt；如果这次想记的和其中某条是同一个意思，text 照抄那一条；确实是新的就写新的。`;
    const pendingList = deps.knownPending?.() ?? [];
    const pendingBlock = pendingList.length === 0
        ? ''
        : `\n\n【我以前记下的关于${ta}的事（people.closes 填这里的 #编号）】\n${pendingList
            .map((item, index) => `#${index + 1} [${item.kind}] ${item.text}`)
            .join('\n')}\n如果这段对话里${ta}让我别记、或那件事已经办完了，把对应编号填进 people.closes。`;
    const growList = deps.knownGrowth?.() ?? [];
    const growBlock = buildGrowthBlock(growList, deps.growthLimit?.());
    const termList = deps.knownTerms?.() ?? [];
    const termBlock = buildTermBlock(termList, ta);
    const selfTermList = deps.knownSelfTerms?.() ?? [];
    const selfTermBlock = buildSelfTermBlock(selfTermList, ta);
    const selfRefList = deps.knownSelfRefs?.() ?? [];
    const selfRefBlock = buildSelfRefBlock(selfRefList, ta);
    const factList = deps.knownFacts?.() ?? [];
    const factBlock = factList.length === 0
        ? ''
        : `\n\n【我记下的事实（people.confirmed 填这里的 #编号；改口时 people.facts 的 replaces 填这里的原文）】\n${factList
            .map((item, index) => `#${index + 1} ${item.text}`)
            .join('\n')}\n${ta}这一批里明确点头、说「对/没错」的，把编号填进 people.confirmed；${ta}只是在说别的事，就留空。`;
    const judgeList = deps.knownJudgments?.() ?? [];
    const judgeBlock = judgeList.length === 0
        ? ''
        : `\n\n【我以前对${ta}的判断（重复或修正时，把那条原文填 people.impressions 的 replaces）】\n${judgeList
            .map((item) => `- [${item.kind}] ${item.text}`)
            .join('\n')}\n这一段里如果是**同一件事**，不要新增——把上面那条原文抄进 replaces；只有真的看错了、要改说法，才新增一条并填 replaces。`;
    const promptBlocks = [
        block('consolidate.dialogue', `下面这段对话里，标「我」的是我说的话，标「${ta}」的是${ta}说的：\n\n【对话】\n${view.text}`),
        ...(observationBlock.trim() === '' ? [] : [block('consolidate.observations', observationBlock.trim())]),
        ...(pendingBlock.trim() === '' ? [] : [block('consolidate.pending', pendingBlock.trim())]),
        ...(judgeBlock.trim() === '' ? [] : [block('consolidate.judgments', judgeBlock.trim())]),
        ...(factBlock.trim() === '' ? [] : [block('consolidate.facts', factBlock.trim())]),
        ...(growBlock.trim() === '' ? [] : [block('consolidate.growth', growBlock.trim())]),
        ...(termBlock.trim() === '' ? [] : [block('consolidate.terms', termBlock.trim())]),
        ...(selfTermBlock.trim() === '' ? [] : [block('consolidate.selfTerms', selfTermBlock.trim())]),
        ...(selfRefBlock.trim() === '' ? [] : [block('consolidate.selfRefs', selfRefBlock.trim())]),
        block('consolidate.footer', '按 system 里的五组合同输出这一段的整理结果：facts / self_facts / people / self / growth。没有的区留空，不要另造事件。'),
    ];
    let text = '';
    let sentSystem = consolidationSystem(ta);
    let sentUser = '';
    try {
        const model = await runConsolidationModel({
            infer: deps.infer,
            ...(deps.scope === undefined ? {} : { scope: deps.scope }),
            turns: deps.turns,
            system: consolidationSystem(ta),
            blocks: promptBlocks,
        });
        sentSystem = model.system;
        sentUser = model.user;
        if (!model.ok) {
            return {
                reason: model.reason,
                failure: model.failure,
                prompt: { system: model.system, sent: model.user },
                terms: [],
                selfTerms: [],
                selfRefs: [],
            };
        }
        text = model.text;
        const terms = extractTerms(text);
        const selfTerms = extractSelfTerms(text);
        const selfRefs = extractSelfRefs(text);
        const disposition = extractDisposition(text);
        const relation = extractRelation(text);
        const observe = extractObserve(text);
        const own = extractOwn(text);
        const ownSettled = extractOwnSettled(text);
        const impressions = extractImpressions(text);
        const facts = await collectReviewedFacts(extractFacts(text) ?? [], deps.turns, deps.who ?? DEFAULT_WHO, deps.factGuard, ta);
        const selfFacts = collectSelfFacts(extractSelfFacts(text) ?? [], deps.turns);
        const confirmed = extractConfirmed(text, factList);
        const commitments = extractCommitments(text) ?? [];
        const userTexts = deps.turns.filter((turn) => turn.role === 'user').map((turn) => turn.text);
        const legacyPending = (impressions ?? [])
            .filter((item) => item.kind === 'pending')
            .filter((item) => item.quote !== undefined &&
            item.action !== undefined &&
            item.done !== undefined &&
            quoteInTexts(item.quote, userTexts))
            .map((item) => ({
            text: item.text,
            why: item.why,
            quote: item.quote,
            action: item.action,
            done: item.done,
        }));
        const todoDrafts = [...commitments, ...legacyPending]
            .filter((item) => quoteInTexts(item.quote, userTexts))
            .filter((item, index, all) => all.findIndex((other) => other.text === item.text && other.quote === item.quote) === index)
            .map((item) => ({ text: item.text, why: item.why, quote: item.quote, action: item.action, done: item.done }));
        const disliked = collectDislikes(impressions ?? [], deps.turns);
        const settled = impressions?.filter((item) => item.kind !== 'pending' && item.kind !== 'dislike' && item.kind !== 'fact');
        const grounded = groundImpressions(settled ?? [], deps.turns);
        const judgments = settled === undefined && disliked.length === 0 ? undefined : [...grounded, ...disliked];
        const closes = extractCloses(text, pendingList);
        const ungrow = extractGrowCloses(text, growList);
        const adopt = extractAdopts(text, observations.map((item) => ({ id: item.text })));
        const unterm = extractTermCloses(text, termList);
        const selfUnterm = extractSelfTermCloses(text, selfTermList);
        const selfRefUnterm = extractSelfRefCloses(text, selfRefList);
        const prefer = extractPrefer(text);
        return {
            terms,
            selfTerms,
            selfRefs,
            prompt: { system: sentSystem, sent: sentUser },
            ...(disposition === undefined ? {} : { disposition }),
            ...(relation === undefined ? {} : { relation }),
            ...(observe === undefined ? {} : { observe }),
            ...(own === undefined ? {} : { own }),
            ...(ownSettled ? { ownSettled: true } : {}),
            ...(judgments === undefined ? {} : { impressions: judgments }),
            ...(todoDrafts.length === 0 ? {} : { todoDrafts }),
            ...(closes === undefined ? {} : { closes }),
            ...(ungrow === undefined ? {} : { ungrow }),
            ...(adopt === undefined ? {} : { adopt }),
            ...(unterm === undefined ? {} : { unterm }),
            ...(selfUnterm === undefined ? {} : { selfUnterm }),
            ...(selfRefUnterm === undefined ? {} : { selfRefUnterm }),
            ...(prefer === undefined ? {} : { prefer }),
            ...(facts.length === 0 ? {} : { facts }),
            ...(selfFacts.length === 0 ? {} : { selfFacts }),
            ...(confirmed === undefined ? {} : { confirmed }),
        };
    }
    catch (error) {
        return {
            reason: error instanceof Error ? error.message : String(error),
            failure: 'broken',
            prompt: { system: sentSystem, sent: sentUser },
            terms: [],
            selfTerms: [],
            selfRefs: [],
        };
    }
}
