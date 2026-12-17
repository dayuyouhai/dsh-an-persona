import { localStamp } from '../core/time.js';
const SLOT_LABEL = {
    summary: '摘要', time: '时间', person: '人物卡', expand: '相近说法', knowledge: '学问',
    literal: '字面', self: '我的说法', fact: '事实', place: '地点', preference: '偏好', quote: '原话',
    artifact: '附件', event: '事件', query: '查询', general: '旧事', bm25: '长尾',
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
function slotLabel(item) {
    const base = SLOT_LABEL[item.slot] ?? item.slot;
    return item.slot === 'query' && item.label !== undefined && item.label !== '' ? `${base}·${item.label}` : base;
}
export function evidenceLines(pack, options) {
    if (pack === undefined)
        return [];
    const lookup = options.source === 'lookup';
    if (pack.items.length === 0 && (!lookup || pack.gaps.length === 0))
        return [];
    const rows = [
        lookup
            ? '我查到的（这一轮自己查的；用上了把编号写进 used）：'
            : '预取证据（系统在你开口前备好的，不是你主动查的；用上了把编号写进 used）：',
    ];
    pack.items.forEach((item, index) => {
        const body = (item.full.trim() === '' ? item.hit.text : item.full).trim();
        const stamp = STAMP_HEAD.test(body) || item.hit.at === '' ? '' : `${localStamp(item.hit.at).slice(5)} `;
        const label = `#${options.startIndex + index + 1}〔${slotLabel(item)}·${STATUS_LABEL[item.status] ?? item.status}〕`;
        const confirm = item.slot === 'self'
            ? (item.raw.card === undefined
                ? '（这是你自己说过的；和你记得的不一样就直说哪条不对，别另编一句。）'
                : '（答案卡：以卡上的最早原话为准；后来的复述不算新证据。和你记得的不一样就直说哪条不对，别另编一句。）')
            : '';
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
    if (!lookup && pack.complete)
        rows.push('（这一轮要用的证据已经备齐，不必再查。）');
    for (const gap of pack.gaps) {
        if (!lookup) {
            rows.push(`（缺口·${gap.slot}：${gap.reason}。${gap.hint}）`);
            continue;
        }
        const name = gap.label ?? SLOT_LABEL[gap.slot] ?? gap.slot;
        rows.push(`（没查到：${name}。${gap.reason}。${gap.hint}）`);
    }
    return rows;
}
