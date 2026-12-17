import { parseTimeIntent, wantsRecordByTime, wantsTalkByTime } from './time_intent.js';
import { planQuery } from './query_plan.js';
import { summaryQuery } from './summary_index.js';
import { contentBigrams, expandTerms } from './expand.js';
export const EVIDENCE_SLOTS = [
    'object',
    'summary',
    'time',
    'person',
    'expand',
    'knowledge',
    'literal',
    'self',
    'fact',
    'place',
    'quote',
    'artifact',
    'event',
    'query',
    'preference',
    'general',
    'bm25',
];
export const GENERAL_RECALL_MAX = 5;
const EVENT_RECALL_MAX = 8;
const PLACE = /(?:在哪|哪里|什么地方|哪个地方|位置|在哪儿)/u;
const ARTIFACT = /提示词|那张图|那个文件|那段代码|表格|文档|附件|截图/u;
const KNOWLEDGE = /学过|学问|知识点|你的想法|想过|念头|观点|立场/u;
const EVENT = /最近|这几天|那几天|发生过|那次|事件|下雨|下雪|天气/u;
const WEATHER = /(?:下雨|下雪|天气|台风|降温|升温)/u;
const DATE_HINT = /日记|日段|那篇|那天|那一天|当天|这天|昨天|今天|早上|中午|晚上|发生了什么|做了什么|聊了什么|说了什么|出了什么事/u;
export const IDENTITY = /我是谁|我叫什么|我是什么样|我在忙|我最近在忙|记得我吗|你叫我|怎么叫我|我让你/u;
const LEARN_ASK = /学过|学了|学到|知识|方法|怎么做|步骤|顺序|技巧|教我|纠错|带人|沟通/u;
const FILE_ASK = /照片|形象图|长什么样|图片|三张/u;
function wantsOldestChat(text) {
    if (/第一句|第一回|头一句|头一回|头一次|初次|最初|最开始|最开头|刚认识/u.test(text))
        return true;
    if (/第一次.*(?:聊天|说话|对话|见面|认识|叫|名字)/u.test(text))
        return true;
    if (/(?:聊天|说话|对话|见面|认识|叫|名字).*第一次/u.test(text))
        return true;
    if (/最早.*(?:聊天|说话|对话|记录|一次|那次|聊)/u.test(text))
        return true;
    if (/(?:聊天|说话|对话|记录|一次|那次).*最早/u.test(text))
        return true;
    if (/认识多久|认识多长时间|认识几年/u.test(text))
        return true;
    return false;
}
function isDated(text, now) {
    const time = parseTimeIntent(text, now);
    return time !== undefined && wantsRecordByTime(text) ? time : undefined;
}
function earlier(left, right) {
    if (left === undefined || left === '')
        return right;
    if (right === undefined || right === '')
        return left;
    return left < right ? left : right;
}
function localDayStart(now, offset) {
    const d = new Date(now);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset).toISOString();
}
function slot(name, query, kinds, limit, required, until, since) {
    return {
        slot: name,
        query,
        kinds,
        limit,
        required,
        ...(since === undefined ? {} : { since }),
        ...(until === undefined ? {} : { until }),
    };
}
export function planContext(input) {
    const text = input.text.trim();
    const now = input.now;
    const before = input.before;
    const queryPlan = planQuery(text);
    const time = isDated(text, now);
    const dated = time !== undefined;
    const parsedTalk = parseTimeIntent(text, now);
    const talk = wantsTalkByTime(text) || (parsedTalk !== undefined && summaryQuery(text) === '');
    const talkTime = talk
        ? parsedTalk ?? {
            since: localDayStart(now, -30),
            until: before ?? new Date(now).toISOString(),
            label: '近30天',
        }
        : undefined;
    const timeTopic = parsedTalk?.date !== undefined &&
        !wantsRecordByTime(text) &&
        !WEATHER.test(text) &&
        !PLACE.test(text) &&
        summaryQuery(text) !== '';
    const wrote = wantsRecordByTime(text);
    const oldest = wantsOldestChat(text);
    const slots = [];
    if (oldest) {
    }
    else if (talkTime !== undefined) {
        slots.push(slot('summary', text, ['summary'], 3, true, talkTime.until, talkTime.since));
    }
    else if (time !== undefined) {
        const query = /那篇|这篇|写的/u.test(text) && !/日记|日段|周记|随笔/u.test(text)
            ? `${text}${time.date === undefined ? '' : ` ${time.date}`} 日记`
            : text;
        const timeSlot = slot('time', query, /日记|日段|周记|随笔/u.test(query) ? ['records'] : ['records', 'events'], 3, true, earlier(time.until, before), time.since);
        if (/日记|日段|周记|随笔/u.test(query))
            timeSlot.retrievalQuery = '日记';
        slots.push(timeSlot);
    }
    else if (wrote) {
        const timeSlot = slot('time', text, ['records', 'chat', 'events'], 3, true, before);
        if (/日记|日段|周记|随笔/u.test(text))
            timeSlot.retrievalQuery = '日记';
        slots.push(timeSlot);
    }
    else if (timeTopic && parsedTalk !== undefined) {
        slots.push(slot('summary', text, ['summary'], 3, false, earlier(parsedTalk.until, before), parsedTalk.since));
    }
    else if (DATE_HINT.test(text) && !WEATHER.test(text)) {
        slots.push(slot('summary', text, ['summary'], 3, false, before, localDayStart(now, -7)));
    }
    if (!oldest && !slots.some((item) => item.slot === 'summary' || item.slot === 'time') && !WEATHER.test(text)) {
        slots.push(slot('summary', text, ['summary'], 1, false, before));
    }
    if (IDENTITY.test(text))
        slots.push(slot('person', text, ['person'], 1, false, before));
    if (expandTerms(text).length > 0)
        slots.push(slot('expand', text, ['chat'], 3, false, before));
    if (LEARN_ASK.test(text)) {
        slots.push(slot('knowledge', text, ['learn'], 4, false, before));
    }
    else if (KNOWLEDGE.test(text)) {
        slots.push(slot('knowledge', text, ['think', 'mind'], 4, false, before));
    }
    if (!oldest && contentBigrams(text).length > 0) {
        slots.push({
            ...slot('self', text, ['self'], 2, false, before),
            selfFacts: true,
            gapOnMiss: queryPlan.intent === 'fact',
        });
        slots.push(slot('fact', text, ['fact'], 2, false, before));
    }
    if (contentBigrams(text).length > 0)
        slots.push(slot('literal', text, ['chat'], 2, false, before));
    if (PLACE.test(text))
        slots.push(slot('place', text, ['person'], 2, true, before));
    if (oldest) {
        const earliest = slot('quote', '', ['chat'], 1, true, before);
        earliest.order = 'oldest';
        slots.push(earliest);
    }
    if (ARTIFACT.test(text) || FILE_ASK.test(text)) {
        slots.push(slot('artifact', text, ['file', 'records'], 1, false, before));
    }
    if (EVENT.test(text)) {
        const eventSlot = slot('event', text, ['events', 'chat'], EVENT_RECALL_MAX, false, before, localDayStart(now, -3));
        const weather = text.match(WEATHER)?.[0];
        if (weather !== undefined) {
            eventSlot.retrievalQuery = weather;
        }
        else if (summaryQuery(text) === '') {
            eventSlot.retrievalQuery = '';
        }
        slots.push(eventSlot);
    }
    if (queryPlan.intent === 'fact') {
        slots.push(slot('preference', text, ['person', 'chat'], 3, true, before));
    }
    slots.push(slot('general', text, ['chat', 'events', 'learn', 'think', 'mind', 'file', 'records'], 6, false, before));
    if (text !== '') {
        const bm25 = slot('bm25', text, ['chat'], 12, false, before);
        bm25.lexicalOnly = true;
        slots.push(bm25);
    }
    return { text, dated, wrote, slots };
}
