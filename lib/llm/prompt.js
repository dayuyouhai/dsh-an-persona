import { LOOKUP_SCOPE_NAMES } from '../memory/lookup_kernel.js';
import { capabilityLines, capabilityRecordLine, capabilityText } from '../core/capability_table.js';
import { emojiLexiconText } from '../core/emoji_lexicon.js';
import { assemble, block } from './prompt_blocks.js';
const OUTPUT_HEAD = (withActions) => '{"why":"我现在什么状态、他这句话什么意思、我开不开口","mind":{"kind":"thought|thread|stance|imagine","text":"半句也行","why":"为什么这么想（可空）","weight":3,"seed":"种子（想象才填）","grounded":true},"speakable":"yes|needs-bridge|no","action":"silent|speak|lookup' +
    (withActions ? '|call' : '') +
    '","messages":["我要说的话"]';
const OUTPUT_IDENTITY = ',"identity":{"claim":"qq:12345","evidence":"他答出了什么","confidence":0到1}';
const OUTPUT_CLAIM = ',"claim":{"type":"fact|inference|state|speculation","evidence":["fact：查到的原文片段，逐字"],"basedOn":["inference：依据的编号或原话"],"bridge":"inference：我怎么会想到这件事"}';
const OUTPUT_TAIL = ',"used":["真用上的编号：旧事写 #71aab598，预取证据写 #1；没用就写 []"],' +
    '"mark":"这件事到这儿算一件：一句话","experience":{"key":"mood|thought|relation|own","value":"简短标注","confidence":0到1},"learn":{"source":"attachment|url|text","url":"他给的网址","text":"值得留下的那段话","which":1,"focus":"为什么值得学","target":"tic","voice":"这是谁的口癖"}';
const OUTPUT_LIFE = ',"life":[{"op":"set|open|confirm|close","slot":"scene|activity|contact","source":"user|self","quote":"原话","text":"原话里的连续片段","ref":"A1/C1","duration":"moment|contact|scene","presence":"together|alone|unknown"}]';
const OUTPUT_TRIAGE_SHAPE = '{"why":"我为什么给这个处置","action":"silent","triage":{"decision":"advance|verify|connect|defer|settle","next":"advance 才写：具体的下一步","note":"为什么这样处置","query":"verify 才写：要查的具体问题","targetRef":"connect 才写：并到哪条 case","waitFor":"defer 才写：等什么","nextAt":"可选：下次回看的绝对时刻 ISO"}}';
function outputShape(withIdentity, withActions, claimRequired = false) {
    return `${OUTPUT_HEAD(withActions)}${withIdentity ? OUTPUT_IDENTITY : ''}${claimRequired ? OUTPUT_CLAIM : ''}${OUTPUT_TAIL}${OUTPUT_LIFE}}`;
}
const LOOKUP_SHAPE = '{"why":"我现在什么状态、他这句话什么意思、我为什么要查","action":"lookup","query":"要查的内容","scope":"' +
    LOOKUP_SCOPE_NAMES.join('|') +
    '","ids":["浮上来的旧事里的编号，如 #71aab598；只按编号展开时 query 留空"],' +
    '"limit":8,"order":"recent|oldest",' +
    '"since":"可选，本机时区 ISO 起点，如 2026-11-18T12:00:00+08:00",' +
    '"until":"可选，本机时区 ISO 终点"}';
const CALL_SHAPE = '{"why":"我现在什么状态、我为什么要用它","action":"call","call":{"name":"【我能用的动作】里列出的名字，照抄","args":{"参数":"按那一节的写法"}}}';
function chatSystem(input) {
    const { platformConnected, actions = false, claimRequired = false } = input;
    const withActions = actions;
    const hands = withActions
        ? [capabilityText('hands.actions'), `调动作写法：${CALL_SHAPE}`, capabilityText('action.callback'), capabilityText('truth.receipt')].join('\n')
        : [capabilityText('hands.none'), capabilityText('truth.receipt')].join('\n');
    return [
        block('kernel.output.rule', '这一轮只回一个 JSON 对象：为什么、想什么、说什么都在字段里，JSON 之外的字一律作废。'),
        block('kernel.say.send', capabilityText('say.send')),
        block('kernel.say.emoji', capabilityText('say.emoji')),
        block('kernel.say.lexicon', emojiLexiconText()),
        block('kernel.mind.diary', capabilityText('mind.diary')),
        block('kernel.flow.order', capabilityText('flow.order')),
        block('kernel.messages.notdiary', capabilityText('messages.notdiary')),
        block('kernel.speakable.judge', capabilityText('speakable.judge')),
        block('kernel.claim.gate', capabilityText('claim.gate')),
        block('kernel.platform.identity', platformConnected ? capabilityText('identity.claim') : ''),
        block('kernel.lookup.catalog', capabilityRecordLine()),
        block('kernel.lookup.capability', capabilityText('lookup.capability')),
        block('kernel.lookup.how', capabilityText('lookup.how')),
        block('kernel.lookup.reply', capabilityText('lookup.reply')),
        block('kernel.lookup.shape', `查询写法：${LOOKUP_SHAPE}`),
        block('kernel.hands', hands),
        block('kernel.recall.float', capabilityText('recall.float')),
        block('kernel.recall.already', capabilityText('recall.already')),
        block('kernel.recall.link', capabilityText('recall.link')),
        block('kernel.recall.word', capabilityText('recall.word')),
        block('kernel.lookup.think', capabilityText('lookup.think')),
        block('kernel.learn.material', capabilityText('learn.material')),
        block('kernel.todo', [...capabilityLines('todo.intake'), ...capabilityLines('todo.exit')].join('\n')),
        block('kernel.life.state', capabilityText('life.state')),
        block('kernel.output.shape', `回话写法：${outputShape(platformConnected, withActions, claimRequired)}`),
        block('kernel.output.example', '例（整轮只回这一个对象）：{"why":"他叫了我一声，我先应","speakable":"yes","action":"speak","messages":["在呀。","你说。"],"used":[]}'),
        block('kernel.experience.note', capabilityText('experience.note')),
        block('kernel.why.rule', capabilityText('why.rule')),
        block('kernel.output.no-tool', capabilityText('output.no-tool')),
        block('kernel.output.json', capabilityText('output.json')),
    ];
}
function triageSystem() {
    return [
        block('kernel.triage.capability', capabilityText('life.triage')),
        block('kernel.triage.action', '这一轮是接管轮：action 固定写 silent，messages 不写；只写 triage。'),
        block('kernel.triage.forbid', '不写 mind / 场景动作 / 搜索字段 / identity / call / speakable / settle / confirm / ask / commitment / remind / learn / mark / used。'),
        block('kernel.triage.state', 'triage 必须改变这一条 case 的状态：advance / verify / connect / defer / settle，五选一。'),
        block('kernel.triage.mind', '不许用一条新念头冒充推进；不许写手上的动作、场景、道具。'),
        block('kernel.triage.shape', `回话写法：${OUTPUT_TRIAGE_SHAPE}`),
        block('kernel.triage.json', capabilityText('output.json')),
    ];
}
export function assembleSystemBlocks(input) {
    return input.triage === true ? triageSystem() : chatSystem(input);
}
export function systemPurpose(input) {
    return input.triage === true ? 'triage' : 'chat';
}
export function assembleSystem(input) {
    return assemble(assembleSystemBlocks(input), {
        purpose: systemPurpose(input),
        audience: 'owner',
        sep: '\n',
    }).text;
}
