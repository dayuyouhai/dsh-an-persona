import { systemClock } from './clock.js';
import { almanacLine } from './almanac.js';
const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
function dayKey(at) {
    const d = new Date(at);
    return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}
export function dayRelation(at, now) {
    if (!Number.isFinite(at) || at > now)
        return 'today';
    if (dayKey(at) === dayKey(now))
        return 'today';
    const n = new Date(now);
    const yesterday = new Date(n.getFullYear(), n.getMonth(), n.getDate() - 1).getTime();
    if (dayKey(at) === dayKey(yesterday))
        return 'yesterday';
    const beforeYesterday = new Date(n.getFullYear(), n.getMonth(), n.getDate() - 2).getTime();
    if (dayKey(at) === dayKey(beforeYesterday))
        return 'before-yesterday';
    return 'older';
}
function periodOf(hour) {
    if (hour < 5)
        return '凌晨';
    if (hour < 7)
        return '清晨';
    if (hour < 9)
        return '早上';
    if (hour < 11)
        return '上午';
    if (hour < 13)
        return '中午';
    if (hour < 17)
        return '下午';
    if (hour < 19)
        return '傍晚';
    if (hour < 23)
        return '晚上';
    return '深夜';
}
function spokenClock(at) {
    const d = new Date(at);
    const hour = d.getHours() % 12 || 12;
    return `${hour}点${String(d.getMinutes()).padStart(2, '0')}`;
}
function stampClock(at) {
    const d = new Date(at);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
function stampDate(at, now) {
    const d = new Date(at);
    const monthDay = `${d.getMonth() + 1}月${d.getDate()}日`;
    return d.getFullYear() === new Date(now).getFullYear() ? monthDay : `${d.getFullYear()}年${monthDay}`;
}
function dayBudget(at) {
    const d = new Date(at);
    const left = 24 * 60 - (d.getHours() * 60 + d.getMinutes());
    if (left < 30)
        return '今天快过完了';
    if (left > 24 * 60 - 30)
        return '今天才刚开始';
    const halfHours = Math.round(left / 30);
    const hours = Math.floor(halfHours / 2);
    if (halfHours % 2 === 1)
        return hours === 0 ? '今天还剩约半个小时' : `今天还剩约${hours}个半小时`;
    return `今天还剩约${hours}个小时`;
}
export function nowLine(at, weather) {
    const d = new Date(at);
    const weekday = WEEKDAYS[d.getDay()] ?? '';
    const almanac = almanacLine(at);
    const weatherText = typeof weather === 'string' ? weather.replace(/\s+/gu, ' ').trim() : '';
    const details = [almanac, weatherText].filter((part) => part !== '').join(' · ');
    return `【现在】${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${weekday} ${periodOf(d.getHours())}${spokenClock(at)}。${dayBudget(at)}。${details === '' ? '' : `${details}。`}`;
}
function withinTodayAgo(minutes) {
    if (minutes < 1)
        return '刚刚';
    if (minutes < 60)
        return `${minutes} 分钟前`;
    return `${Math.round(minutes / 60)} 小时前`;
}
export function agoLabel(at, now) {
    if (at === undefined || at === '')
        return '';
    const ms = Date.parse(at);
    if (!Number.isFinite(ms))
        return '';
    const relation = dayRelation(ms, now);
    let inner;
    if (relation === 'today') {
        const minutes = Math.max(0, Math.round((now - ms) / 60_000));
        inner = `今天 ${withinTodayAgo(minutes)}`;
    }
    else if (relation === 'yesterday') {
        inner = `昨天 ${stampClock(ms)}`;
    }
    else if (relation === 'before-yesterday') {
        inner = `前天 ${stampClock(ms)}`;
    }
    else {
        inner = `${stampDate(ms, now)} ${stampClock(ms)}`;
    }
    return `（${inner}）`;
}
export function elapsedPhrase(at, now) {
    if (at === undefined || at === '')
        return '';
    const ms = Date.parse(at);
    if (!Number.isFinite(ms))
        return '';
    const relation = dayRelation(ms, now);
    if (relation === 'today') {
        return ` ${withinTodayAgo(Math.max(0, Math.round((now - ms) / 60_000)))}`;
    }
    if (relation === 'yesterday')
        return `昨天 ${stampClock(ms)}`;
    if (relation === 'before-yesterday')
        return `前天 ${stampClock(ms)}`;
    return `${stampDate(ms, now)} ${stampClock(ms)}`;
}
export function gapOpening(lastAt, now) {
    const at = lastAt === undefined || lastAt === '' ? Number.NaN : Date.parse(lastAt);
    if (!Number.isFinite(at))
        return { head: '刚才的对话', resume: true };
    const minutes = Math.max(0, Math.round((now - at) / 60_000));
    if (minutes < 30)
        return { head: '刚才的对话', resume: true };
    if (minutes < 360 && dayRelation(at, now) === 'today') {
        return { head: '今天早些时候聊过', resume: false };
    }
    const hours = Math.max(1, Math.round(minutes / 60));
    if (hours < 24)
        return { head: `上次聊天是 ${hours} 小时前`, resume: false };
    const days = Math.round(hours / 24);
    if (days <= 7)
        return { head: `上次聊天是 ${days} 天前`, resume: false };
    return { head: `上次聊天是 ${days} 天前，很久了`, resume: false };
}
export function localTimeZone() {
    const override = process.env['DSH_PERSONA_TIME_ZONE']?.trim() ?? '';
    return override !== '' ? override : Intl.DateTimeFormat().resolvedOptions().timeZone;
}
function zonedParts(at) {
    const parts = new Intl.DateTimeFormat('zh-CN', {
        timeZone: localTimeZone(),
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    }).formatToParts(new Date(at));
    const out = {};
    for (const part of parts)
        out[part.type] = part.value;
    return out;
}
export function localTime(iso, now = systemClock.now()) {
    const at = Date.parse(iso);
    if (!Number.isFinite(at))
        return '';
    const parts = zonedParts(at);
    const sameYear = Number(parts['year']) === Number(zonedParts(now)['year']);
    const year = sameYear ? '' : `${Number(parts['year'])}年`;
    return `${year}${Number(parts['month'])}月${Number(parts['day'])}日 ${parts['hour']}:${parts['minute']}`;
}
export function localDateKey(at = systemClock.now()) {
    const ms = typeof at === 'string' ? Date.parse(at) : at;
    if (!Number.isFinite(ms))
        return '';
    const parts = zonedParts(ms);
    return `${parts['year']}-${parts['month']}-${parts['day']}`;
}
export function localStamp(iso) {
    const at = Date.parse(iso);
    if (!Number.isFinite(at))
        return iso;
    const parts = zonedParts(at);
    return `${parts['year']}-${parts['month']}-${parts['day']} ${parts['hour']}:${parts['minute']}`;
}
export function localClock(iso) {
    const at = Date.parse(iso);
    if (!Number.isFinite(at))
        return '';
    const parts = zonedParts(at);
    return `${parts['hour']}:${parts['minute']}`;
}
export function localDateLabel(dateKey) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
    if (match === null)
        return dateKey;
    return `${Number(match[1])}年${Number(match[2])}月${Number(match[3])}日`;
}
export function localHour(at = systemClock.now()) {
    const ms = typeof at === 'string' ? Date.parse(at) : at;
    if (!Number.isFinite(ms))
        return 0;
    return Number(zonedParts(ms)['hour']);
}
export function localMinute(at = systemClock.now()) {
    const ms = typeof at === 'string' ? Date.parse(at) : at;
    if (!Number.isFinite(ms))
        return 0;
    return Number(zonedParts(ms)['minute']);
}
export function localDay(iso, now = systemClock.now()) {
    const full = localTime(iso, now);
    const cut = full.indexOf(' ');
    return cut < 0 ? full : full.slice(0, cut);
}
function dayDiff(at, now) {
    const dayNumber = (value) => {
        const parts = zonedParts(value);
        return Date.UTC(Number(parts['year']), Number(parts['month']) - 1, Number(parts['day'])) / 86_400_000;
    };
    return Math.round(dayNumber(now) - dayNumber(at));
}
export function localTimeAgo(iso, now = systemClock.now()) {
    const base = localTime(iso, now);
    if (base === '')
        return '';
    const at = Date.parse(iso);
    const days = dayDiff(at, now);
    const span = days <= 0
        ? withinTodayAgo(Math.max(0, Math.round((now - at) / 60_000)))
        : days === 1
            ? '昨天'
            : `${days} 天前`;
    return `${base}（${span}）`;
}
