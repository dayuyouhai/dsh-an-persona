import { block } from '../llm/prompt_blocks.js';
import { OWNER_SCOPE } from '../core/scope.js';
import { DEFAULT_WHO } from '../memory/events.js';
import { quoteInTexts } from '../memory/people_todo.js';
import { consolidationSystem } from './consolidation_prompt.js';
import { collectDislikes, collectReviewedFacts, groundImpressions } from './consolidation_facts.js';
import { buildGrowthBlock, buildSelfTermBlock, buildTermBlock } from './consolidation_undo.js';
import { chatIdsByTurn, resolveSpans } from './consolidation_spans.js';
import { extractCloses, extractCommitments, extractConfirmed, extractDisposition, extractEvents, extractFacts, extractAdopts, extractGrowCloses, extractImpressions, extractObserve, extractOwn, extractOwnSettled, extractPrefer, extractRelation, extractSelfTermCloses, extractSelfTerms, extractTermCloses, extractTerms, fillEntities, } from './consolidation_parse.js';
import { judgeOutput } from './consolidation_verdict.js';
function renderScript(turns, marks, ta) {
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
        return { events: 0, reason: 'empty-batch', failure: 'empty-batch', terms: [], selfTerms: [] };
    const ta = deps.counterpartPronoun ?? 'Ta';
    const marks = deps.marks ?? [];
    const view = renderScript(deps.turns, marks, ta);
    const observations = deps.observations?.() ?? [];
    const observationBlock = observations.length === 0
        ? ''
        : `\n\n【我已经记下的、还没定的侧面（认不认由我，不认就留空，不用每条都表态）】\n${observations
            .map((item, index) => `#${index + 1} ${item.text}`)
            .join('\n')}\n如果某一侧确实是现在的我，把编号填进 growth.adopt；如果这次想记的和其中某条是同一个意思，text 照抄那一条；确实是新的就写新的。`;
    const known = deps.knownEvents?.() ?? [];
    const knownLimit = 200;
    const knownShown = known.length > knownLimit ? known.slice(-knownLimit) : known;
    const knownBlock = knownShown.length === 0
        ? ''
        : `\n\n【我以前记过这些场合（重复的 repeatOf 填这里的 #编号）】\n${knownShown
            .map((event, index) => `#${index + 1} ${event.title}`)
            .join('\n')}${known.length > knownLimit
            ? `\n（只列了最近 ${knownLimit} 条，更早的没列出来——更早的事按我的印象判断。）`
            : ''}`;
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
        ...(knownBlock.trim() === '' ? [] : [block('consolidate.known', knownBlock.trim())]),
        ...(pendingBlock.trim() === '' ? [] : [block('consolidate.pending', pendingBlock.trim())]),
        ...(judgeBlock.trim() === '' ? [] : [block('consolidate.judgments', judgeBlock.trim())]),
        ...(factBlock.trim() === '' ? [] : [block('consolidate.facts', factBlock.trim())]),
        ...(growBlock.trim() === '' ? [] : [block('consolidate.growth', growBlock.trim())]),
        ...(termBlock.trim() === '' ? [] : [block('consolidate.terms', termBlock.trim())]),
        ...(selfTermBlock.trim() === '' ? [] : [block('consolidate.selfTerms', selfTermBlock.trim())]),
        block('consolidate.footer', '按 system 里的五组合同输出这一段的整理结果：events / people / self / growth / session。这一段里有没有值得记住的场合？有就写成事件，没有就给我空数组。'),
    ];
    let text = '';
    let result;
    let stop;
    let sentSystem = consolidationSystem(ta);
    let sentUser = '';
    try {
        result = await deps.infer.run({
            purpose: 'consolidate',
            scope: deps.scope ?? OWNER_SCOPE,
            systemBlocks: [block('consolidate.system', consolidationSystem(ta))],
            blocks: promptBlocks,
            evidence: deps.turns
                .filter((turn) => turn.role === 'user')
                .map((turn, index) => ({
                id: turn.id ?? `turn-${index}`,
                kind: 'chat',
                at: turn.at ?? '',
                text: turn.text,
                verified: true,
            })),
            temperature: 0.3,
        });
        sentSystem = result.system;
        sentUser = result.user;
        if (!result.ok) {
            return {
                events: 0,
                reason: result.reason,
                failure: result.reason === 'no-model' ? 'no-model' : 'busy',
                prompt: { system: result.system, sent: result.user },
                terms: [],
                selfTerms: [],
            };
        }
        stop = result.stop;
        text = result.text;
        const drafts = extractEvents(text);
        if (drafts === undefined) {
            const verdict = judgeOutput(text);
            return {
                events: 0,
                reason: verdict.reason,
                failure: verdict.failure,
                prompt: { system: sentSystem, sent: sentUser },
                terms: [],
                selfTerms: [],
            };
        }
        const terms = extractTerms(text);
        const selfTerms = extractSelfTerms(text);
        const disposition = extractDisposition(text);
        const relation = extractRelation(text);
        const observe = extractObserve(text);
        const own = extractOwn(text);
        const ownSettled = extractOwnSettled(text);
        const impressions = extractImpressions(text);
        const facts = await collectReviewedFacts(extractFacts(text) ?? [], deps.turns, deps.who ?? DEFAULT_WHO, deps.factGuard, ta);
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
        const prefer = extractPrefer(text);
        const kept = drafts.filter((draft) => draft.title.trim() !== '');
        if (kept.length === 0) {
            return {
                events: 0,
                reason: 'nothing-to-keep',
                terms,
                selfTerms,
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
                ...(prefer === undefined ? {} : { prefer }),
                ...(facts.length === 0 ? {} : { facts }),
                ...(confirmed === undefined ? {} : { confirmed }),
            };
        }
        const pendingEvents = [];
        const firstIdByTitle = new Map();
        for (const event of known) {
            const key = event.title.trim();
            if (key !== '' && !firstIdByTitle.has(key))
                firstIdByTitle.set(key, event.id);
        }
        const spans = resolveSpans(kept, view.turnEnds, chatIdsByTurn(deps.turns), { from: deps.from, to: deps.to });
        const batchTurns = deps.turns.filter((turn) => turn.role === 'user').length;
        for (const [index, draft] of kept.entries()) {
            const repeatRef = draft.repeatOfRef !== undefined && draft.repeatOfRef <= knownShown.length
                ? knownShown[draft.repeatOfRef - 1]?.id
                : undefined;
            const repeatTitle = (draft.repeatOf ?? '').trim();
            const repeatOf = repeatRef ?? (repeatTitle === '' ? undefined : firstIdByTitle.get(repeatTitle));
            const span = spans[index] ?? { at: deps.to, from: deps.from, to: deps.to, turns: batchTurns, chatIds: [] };
            const input = {
                at: span.at,
                who: deps.who ?? DEFAULT_WHO,
                scope: deps.scope ?? deps.who ?? DEFAULT_WHO,
                from: span.from,
                to: span.to,
                title: draft.title.trim(),
                what: draft.what.trim(),
                entities: fillEntities(draft.entities, `${draft.title}${draft.what}`),
                stance: draft.stance === undefined ? '' : draft.stance.trim(),
                turns: span.turns,
                weight: draft.weight,
                source: 'consolidation',
                ...(span.chatIds.length === 0 ? {} : { chatIds: span.chatIds }),
                ...(repeatOf === undefined ? {} : { repeatOf }),
            };
            pendingEvents.push(input);
        }
        return {
            events: pendingEvents.length,
            pendingEvents,
            terms,
            selfTerms,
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
            ...(prefer === undefined ? {} : { prefer }),
            ...(facts.length === 0 ? {} : { facts }),
            ...(confirmed === undefined ? {} : { confirmed }),
        };
    }
    catch (error) {
        const why = stop;
        return {
            events: 0,
            reason: why === undefined
                ? (error instanceof Error ? error.message : String(error))
                : `timeout-${why}:text=${text.length}`,
            failure: why === undefined ? 'broken' : 'timeout',
            prompt: { system: sentSystem, sent: sentUser },
            terms: [],
            selfTerms: [],
        };
    }
}
