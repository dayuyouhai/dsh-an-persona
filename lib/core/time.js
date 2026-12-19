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
export function nowLine(at, weather, sky) {
    const d = new Date(at);
    const weekday = WEEKDAYS[d.getDay()] ?? '';
    const almanac = almanacLine(at);
    const weatherText = typeof weather === 'string' ? weather.replace(/\s+/gu, ' ').trim() : '';
    const skyText = typeof sky === 'string' ? sky.replace(/\s+/gu, ' ').trim() : '';
    const details = [almanac, weatherText, skyText].filter((part) => part !== '').join(' · ');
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
function calendarDayDiff(at, now) {
    const start = new Date(at);
    const end = new Date(now);
    const dayNumber = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;
    return Math.round(dayNumber(end) - dayNumber(start));
}
function spanPhrase(at, now) {
    const minutes = Math.max(0, Math.round((now - at) / 60_000));
    if (minutes < 60)
        return withinTodayAgo(minutes);
    const hours = Math.max(1, Math.round(minutes / 60));
    if (hours < 24)
        return `${hours} 小时前`;
    const days = calendarDayDiff(at, now);
    return days <= 7 ? `${days} 天前` : `${days} 天前，很久了`;
}
export function gapOpening(lastUserAt, now, lastTalkAt, lastTalkIsWake = false) {
    const userMs = lastUserAt === undefined || lastUserAt === '' ? Number.NaN : Date.parse(lastUserAt);
    const talkMs = lastTalkAt === undefined || lastTalkAt === '' ? Number.NaN : Date.parse(lastTalkAt);
    const user = Number.isFinite(userMs) ? userMs : talkMs;
    if (!Number.isFinite(user))
        return { head: '刚才的对话', resume: true };
    const talk = Number.isFinite(talkMs) ? Math.max(talkMs, user) : user;
    const userMinutes = Math.max(0, Math.round((now - user) / 60_000));
    const talkMinutes = Math.max(0, Math.round((now - talk) / 60_000));
    if (userMinutes < 30)
        return { head: '刚才的对话', resume: true };
    const wake = talk > user && lastTalkIsWake;
    let head;
    if (talkMinutes < 30) {
        head = wake ? '我刚刚自己起过头' : '刚才的对话';
    }
    else if (talkMinutes < 360 && dayRelation(talk, now) === 'today') {
        head = '今天早些时候聊过';
    }
    else {
        head = `上次聊天是 ${spanPhrase(talk, now)}`;
    }
    const notes = [];
    if (wake && talkMinutes >= 30)
        notes.push('我起的头');
    if (userMinutes - talkMinutes >= 30)
        notes.push(`他上次说话是 ${spanPhrase(user, now)}`);
    if (notes.length > 0)
        head += `（${notes.join('；')}）`;
    return { head, resume: false };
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
function isLeapYear(y) {
    return y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
}
function daysInMonth(y, m) {
    if (m === 2)
        return isLeapYear(y) ? 29 : 28;
    return m === 4 || m === 6 || m === 9 || m === 11 ? 30 : 31;
}
function dateKeyParts(dateKey) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(dateKey);
    if (match === null)
        return undefined;
    const y = Number(match[1]);
    const m = Number(match[2]);
    const d = Number(match[3]);
    if (y < 1 || m < 1 || m > 12 || d < 1 || d > daysInMonth(y, m))
        return undefined;
    return { y, m, d };
}
function nextDateParts(y, m, d) {
    if (d < daysInMonth(y, m))
        return { y, m, d: d + 1 };
    if (m < 12)
        return { y, m: m + 1, d: 1 };
    return { y: y + 1, m: 1, d: 1 };
}
function zonedMidnightMs(y, m, d) {
    const guess = Date.UTC(y, m - 1, d, 0, 0, 0);
    const offsetAt = (ms) => {
        const parts = zonedParts(ms);
        const hour = Number(parts['hour']) % 24;
        const wall = Date.UTC(Number(parts['year']), Number(parts['month']) - 1, Number(parts['day']), hour, Number(parts['minute']));
        return wall - ms;
    };
    const first = guess - offsetAt(guess);
    return guess - offsetAt(first);
}
export function localDateStartMs(dateKey) {
    const parts = dateKeyParts(dateKey);
    return parts === undefined ? undefined : zonedMidnightMs(parts.y, parts.m, parts.d);
}
export function localDateEndMs(dateKey) {
    const parts = dateKeyParts(dateKey);
    if (parts === undefined)
        return undefined;
    const next = nextDateParts(parts.y, parts.m, parts.d);
    return zonedMidnightMs(next.y, next.m, next.d) - 1;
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
