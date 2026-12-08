import { localClock, localStamp } from '../core/time.js';
const MAX_SECTIONS_IN_TEXT = 4;
const MAX_SESSIONS_IN_TEXT = 4;
function clip(text, max) {
    const flat = text.replace(/\s+/gu, ' ').trim();
    return flat.length <= max ? flat : `${flat.slice(0, max)}…`;
}
function clockOf(value) {
    return localClock(value);
}
function dayClockOf(value) {
    return localStamp(value).slice(5);
}
export function renderSummaryPacket(packet, maxChars = packet.maxChars) {
    const head = packet.level === 'day'
        ? `[一天] ${packet.date} ${packet.title}`
        : packet.level === 'window'
            ? `[时间窗] ${dayClockOf(packet.from)}–${clockOf(packet.to)}（还没有日段/会话摘要，下面是原话）`
            : `[${packet.level === 'section' ? '日段' : '会话'}] ${dayClockOf(packet.from)}–${clockOf(packet.to)} ${packet.title}`;
    const lines = [head];
    if (packet.text.trim() !== '')
        lines.push(`摘要：${clip(packet.text, 160)}`);
    for (const section of packet.sections.slice(0, MAX_SECTIONS_IN_TEXT)) {
        lines.push(`日段 ${clockOf(section.from)}–${clockOf(section.to)} ${section.title}：${clip(section.text, 100)}`);
    }
    for (const session of packet.sessions.slice(0, MAX_SESSIONS_IN_TEXT)) {
        lines.push(`会话 ${clockOf(session.from)}–${clockOf(session.to)}：${clip(session.text, 120)}`);
    }
    if (packet.chats.length > 0) {
        lines.push('原话：');
        for (const chat of packet.chats) {
            lines.push(`${clockOf(chat.at)} ${chat.role === 'user' ? '他' : '我'}：${clip(chat.text, 140)}（chat:${chat.id}）`);
        }
    }
    const omitted = Math.max(0, packet.counts.chats - packet.chats.length);
    const detail = omitted > 0 && packet.pointers.length > 0
        ? `，另 ${omitted} 条可展开：${packet.pointers.map((id) => `chat:${id}`).join(' ')}`
        : '';
    const state = packet.coverage === 'full' ? '这一段已给全，直接用' : '这一段还没整理完，先给已有的原话';
    const matches = packet.matchCount > 0 ? `，命中 ${packet.matchCount} 条` : '';
    const footer = `（${packet.counts.sessions} 段会话 / ${packet.counts.chats} 条聊天；已带 ${packet.chats.length} 条原话${detail}${matches}；${state}）`;
    const body = [...lines];
    while (body.length > 2 && `${body.join('\n')}\n${footer}`.length > maxChars)
        body.pop();
    const dropped = lines.length - body.length;
    const note = dropped > 0 ? `（还有 ${dropped} 行未展开）` : '';
    return `${body.join('\n')}\n${footer}${note}`;
}
