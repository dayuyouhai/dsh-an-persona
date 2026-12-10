import { statsLine, sessionLearnLines } from './stats.js';
import { hitsText } from '../memory/lookup_hit.js';
import { agoLabel, gapOpening, localStamp } from '../core/time.js';
import { audienceOf, OWNER_SCOPE, platformLabelOf } from '../core/scope.js';
import { block, allows, promptOrder } from './prompt_blocks.js';
function turnOpening(trigger) {
    switch (trigger) {
        case 'heartbeat':
        case 'timer':
            return '这一轮是我自己起的头。';
        case 'command':
            return '这一轮是他叫我。';
        default:
            return '';
    }
}
export function isAutonomousRound(trigger) {
    return trigger !== 'message' && trigger !== 'command';
}
const SLOT_LABEL = {
    summary: '摘要', time: '时间', person: '人物卡', expand: '相近说法', knowledge: '学问',
    literal: '字面', self: '我的说法', place: '地点', preference: '偏好', quote: '原话',
    artifact: '附件', event: '事件', general: '旧事', bm25: '长尾',
};
const STATUS_LABEL = { hit: '可引', weak: '间接', conflict: '互斥' };
const STAMP_HEAD = /^\d{1,2}月\d{1,2}日 \d{1,2}:\d{2}/u;
function titleOf(item) {
    const first = item.full.split('\n').map((line) => line.trim()).find((line) => line !== '') ?? '';
    const flat = first
        .replace(/^【[^】]{1,12}】/u, '')
        .replace(STAMP_HEAD, '')
        .replace(/[（(][^）)]{0,16}[）)]\s*$/u, '')
        .replace(/\s+/gu, ' ')
        .trim();
    return flat.length > 20 ? flat.slice(0, 20) : flat;
}
function evidenceLines(pack) {
    if (pack === undefined || pack.items.length === 0)
        return [];
    const rows = [];
    pack.items.forEach((item, index) => {
        const body = (item.full.trim() === '' ? item.hit.text : item.full).trim();
        const stamp = STAMP_HEAD.test(body) || item.hit.at === '' ? '' : `${localStamp(item.hit.at).slice(5)} `;
        const label = `#${index + 1}〔${SLOT_LABEL[item.slot] ?? item.slot}·${STATUS_LABEL[item.status] ?? item.status}〕`;
        const confirm = item.slot === 'self' ? '（这是你自己说过的；和你记得的不一样就直说哪条不对，别另编一句。）' : '';
        const title = titleOf(item);
        const flatFirst = (body.split('\n')[0] ?? '')
            .replace(/^【[^】]{1,12}】/u, '')
            .replace(STAMP_HEAD, '')
            .replace(/\s+/gu, ' ')
            .trim();
        if (body.length <= 120 || title === '' || flatFirst.startsWith(title)) {
            rows.push(`${label} ${stamp}${body}${confirm}`);
        }
        else {
            const quoted = `${body}${confirm}`.split('\n').map((line) => (line === '' ? '' : `  ${line}`)).join('\n');
            rows.push(`${label} ${title}\n${quoted}`);
        }
        if (item.sessionSummary === undefined || item.sessionSummary.trim() === '')
            return;
        rows.push(`  所属摘要：${item.sessionSummary.trim()}`);
    });
    if (pack.complete)
        rows.push('（这一轮要用的证据已经备齐，不必再查。）');
    for (const gap of pack.gaps)
        rows.push(`（缺口·${gap.slot}：${gap.reason}。${gap.hint}）`);
    return rows;
}
function ownWordLine(report) {
    if (report === undefined || report.words.length === 0)
        return '';
    const parts = report.words.map((stat) => {
        const since = stat.firstDay === '' ? '' : `，${stat.firstDay.slice(5)} 起`;
        return `${stat.word}（他说过 ${stat.count} 条${since}）`;
    });
    const rest = report.unspoken > 0 ? `；其余 ${report.unspoken} 个词他没说过。` : '。';
    return `〔他这句里的旧词〕${parts.join('、')}${rest}`;
}
export function situationSections(input, audience) {
    const sections = [];
    let current;
    const flush = () => {
        if (current === undefined)
            return;
        const text = current.rows.join('\n');
        if (current.denied) {
            if (current.had)
                sections.push(current);
        }
        else if (text.trim() !== '') {
            sections.push(current);
        }
        current = undefined;
    };
    const begin = (id, options = {}) => {
        flush();
        const spec = block(id, '');
        current = {
            id: spec.id,
            name: spec.name,
            slot: spec.slot,
            rows: [],
            denied: !allows(id, 'chat', audience),
            had: false,
            order: promptOrder(id, 'user'),
            blankBefore: options.blankBefore === true,
        };
    };
    const push = (text) => {
        const trimmed = text.trim();
        if (trimmed === '')
            return;
        if (current === undefined)
            return;
        if (current.denied) {
            current.had = true;
            return;
        }
        current.rows.push(trimmed);
    };
    const labeled = (id, label, values) => {
        begin(id);
        const rows = (values ?? []).map((line) => line.trim()).filter((line) => line !== '');
        if (rows.length === 0)
            return;
        push(label);
        for (const line of rows)
            push(`- ${line}`);
    };
    begin('chat.personNow');
    for (const line of input.personNote ?? [])
        push(line);
    begin('chat.todo');
    push(input.todoBlock ?? '');
    begin('chat.lifeToday');
    for (const line of input.lifeToday ?? [])
        push(line);
    begin('chat.stats');
    if (input.stats !== undefined)
        push(statsLine(input.stats));
    begin('chat.sessionLearn', { blankBefore: (input.sessionLearn?.length ?? 0) > 0 });
    const learned = sessionLearnLines(input.sessionLearn);
    for (const line of learned)
        push(line);
    begin('chat.capabilities');
    for (const line of input.capabilities ?? [])
        push(line);
    begin('chat.receipt');
    for (const line of input.receipt ?? [])
        push(line);
    begin('chat.lifeState');
    for (const line of input.lifeState ?? [])
        push(line);
    begin('chat.now');
    for (const line of input.brief.split('\n'))
        push(line);
    labeled('chat.sessionSummary', '前面聊过的：', input.sessionSummary === undefined ? undefined : [input.sessionSummary]);
    labeled('chat.todayTimeline', '今天早些时候：', input.todayTimeline);
    labeled('chat.dayDigest', '最近几天：', input.dayDigest);
    labeled('chat.memories', '我记得的事：', hitsText(input.memories));
    labeled('chat.turnNotes', '这一轮刚做的：', input.turnNotes);
    begin('chat.scene');
    const scene = (input.scene ?? []).map((line) => line.trim()).filter((line) => line !== '');
    if (scene.length > 0) {
        push('此刻：');
        for (const line of scene)
            push(`- ${line}`);
    }
    flush();
    sections.sort((left, right) => left.order - right.order);
    const lines = [];
    const trace = [];
    for (const section of sections) {
        const text = section.rows.join('\n');
        if (section.denied) {
            trace.push({ id: section.id, name: section.name, slot: section.slot, chars: 0, denied: true });
            continue;
        }
        if (text.trim() === '')
            continue;
        if (section.blankBefore && lines.length > 0)
            lines.push('');
        lines.push(...section.rows);
        trace.push({ id: section.id, name: section.name, slot: section.slot, chars: text.length });
    }
    return { lines, trace };
}
export function situationLines(input) {
    return situationSections(input, audienceOf(input.scope ?? OWNER_SCOPE)).lines;
}
export function buildMessages(input, situation, trace) {
    const note = (id, text) => {
        if (trace === undefined || text.trim() === '')
            return;
        const spec = block(id, text);
        trace.push({ id: spec.id, name: spec.name, slot: spec.slot, chars: spec.chars });
    };
    const now = input.now ?? Date.now();
    const lines = [];
    let lastAt;
    let lastUserInWindow;
    let lastWakeAt;
    for (const turn of input.history ?? []) {
        const text = turn.text.trim();
        const note = typeof turn.attachmentNote === 'string' ? turn.attachmentNote.trim() : '';
        const attachNote = note === '' ? '' : `〔${note}〕`;
        if (text === '' && attachNote === '')
            continue;
        if (turn.at !== undefined && turn.at !== '')
            lastAt = turn.at;
        if (turn.role !== 'persona' && turn.at !== undefined && turn.at !== '')
            lastUserInWindow = turn.at;
        if (turn.role === 'persona' && turn.src === 'wake' && turn.at !== undefined && turn.at !== '')
            lastWakeAt = turn.at;
        const whyNote = turn.role === 'persona' && typeof turn.why === 'string' && turn.why.trim() !== ''
            ? `（我那时在想：${turn.why.trim()}）`
            : '';
        const who = turn.role === 'persona'
            ? (turn.src === 'wake' ? '我（自己起的头）' : '我')
            : '他';
        lines.push(`${who}${agoLabel(turn.at, now)}：${text}${attachNote}${whyNote}`);
    }
    const gap = gapOpening(input.lastUserAt ?? lastUserInWindow ?? lastAt, now, lastAt, lastWakeAt !== undefined && lastWakeAt === lastAt);
    const isSelfInitiated = isAutonomousRound(input.trigger);
    const opening = turnOpening(input.trigger);
    note('chat.opening', opening);
    const situationText = situation.join('\n');
    note('chat.situation', situationText === '' ? '' : `（下面是我此刻的样子，不是他说的话。）\n${situationText}`);
    const gapLines = lines.length === 0
        ? []
        : [
            `${gap.head}。「我」是一直在说话的那个自己；「我」行是我说过的话，不等于发生过。`,
            ...(gap.resume ? [] : ['隔了这么久，不用接着上次的话头。']),
        ];
    const evidenceBlock = evidenceLines(input.evidence);
    const evidenceOut = evidenceBlock.length === 0
        ? []
        : ['预取证据（系统在你开口前备好的，不是你主动查的；用上了把编号写进 used）：', ...evidenceBlock.map((row) => `- ${row}`)];
    note('chat.evidence', evidenceOut.join('\n'));
    note('chat.history', lines.join('\n'));
    note('chat.gap', gapLines.join('\n'));
    const wordLine = isSelfInitiated ? '' : ownWordLine(input.ownWords);
    note('chat.ownWords', wordLine);
    const fromLabel = platformLabelOf(input.from);
    const fromLine = fromLabel === '' ? '' : `（这一句来自${fromLabel}）`;
    note('chat.from', fromLine);
    const tail = isSelfInitiated
        ? lines.length === 0
            ? []
            : ['—— 以上都是过去的话。往下这一段是我自己的时间。']
        : [
            ...(wordLine === '' ? [] : [wordLine]),
            ...(fromLine === '' ? [] : [fromLine]),
            ...(lines.length === 0 ? [] : ['现在他说：']),
            input.text,
        ];
    const fileBlocks = (input.attachments ?? [])
        .filter((attachment) => attachment.kind === 'text')
        .map((attachment) => `【附件·${attachment.name}】\n${attachment.text}`);
    note('chat.files', fileBlocks.join('\n\n'));
    const blocks = [];
    if (opening !== '')
        blocks.push([opening]);
    if (situationText !== '')
        blocks.push([`（下面是我此刻的样子，不是他说的话。）\n${situationText}`]);
    if (evidenceOut.length > 0)
        blocks.push(evidenceOut);
    if (lines.length > 0)
        blocks.push([lines.join('\n'), ...gapLines]);
    if (tail.length > 0)
        blocks.push(tail);
    if (fileBlocks.length > 0)
        blocks.push(fileBlocks);
    const text = blocks.map((part) => part.join('\n')).join('\n\n');
    const imageParts = (input.attachments ?? [])
        .filter((attachment) => attachment.kind === 'image')
        .map((attachment) => ({ type: 'image', attachment: attachment.ref }));
    if (imageParts.length > 0) {
        trace?.push({ id: 'chat.images', name: '附件·图片', slot: 'parts', chars: 0 });
    }
    note('chat.current', input.text);
    const parts = [{ type: 'text', text: text === '' ? input.text : text }, ...imageParts];
    return [{ role: 'user', content: parts }];
}
