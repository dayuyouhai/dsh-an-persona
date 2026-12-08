const WEEKDAY = {
    一: 0,
    二: 1,
    三: 2,
    四: 3,
    五: 4,
    六: 5,
    日: 6,
    天: 6,
};
function dayStart(at) {
    return new Date(at.getFullYear(), at.getMonth(), at.getDate(), 0, 0, 0, 0);
}
function dayEnd(at) {
    return new Date(at.getFullYear(), at.getMonth(), at.getDate(), 23, 59, 59, 999);
}
function addDays(at, days) {
    const next = new Date(at.getTime());
    next.setDate(next.getDate() + days);
    return next;
}
function weekStart(at) {
    const start = dayStart(at);
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    return start;
}
function rangeOf(since, until, label) {
    return { since: since.toISOString(), until: until.toISOString(), label };
}
function dayRange(at, offset, label) {
    const target = addDays(at, offset);
    return rangeOf(dayStart(target), dayEnd(target), label);
}
function weekRange(at, weeksBack, label) {
    const start = addDays(weekStart(at), -7 * weeksBack);
    return rangeOf(start, dayEnd(addDays(start, 6)), label);
}
function weekdayRange(at, weeksBack, weekday, label) {
    const target = addDays(weekStart(at), -7 * weeksBack + weekday);
    return rangeOf(dayStart(target), dayEnd(target), label);
}
function monthRange(at, monthsBack, label) {
    const start = new Date(at.getFullYear(), at.getMonth() - monthsBack, 1, 0, 0, 0, 0);
    const until = new Date(at.getFullYear(), at.getMonth() - monthsBack + 1, 0, 23, 59, 59, 999);
    return rangeOf(start, until, label);
}
function normalizeDigits(text) {
    return text.replace(/[０-９]/gu, (char) => String.fromCharCode(char.charCodeAt(0) - 0xfee0));
}
function validDay(year, month, day) {
    const at = new Date(year, month - 1, day);
    return at.getFullYear() === year && at.getMonth() === month - 1 && at.getDate() === day;
}
function absoluteDate(source, base) {
    const full = source.match(/(\d{4})\s*[年/-]\s*(\d{1,2})\s*[月/-]\s*(\d{1,2})\s*[日号]?/u);
    const short = full === null ? source.match(/(?:^|[^\d])(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]?/u) : null;
    const year = full === null ? base.getFullYear() : Number(full[1]);
    const month = Number(full?.[2] ?? short?.[1]);
    const day = Number(full?.[3] ?? short?.[2]);
    if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day))
        return undefined;
    if (!validDay(year, month, day))
        return undefined;
    const target = new Date(year, month - 1, day);
    const label = full?.[0] ?? short?.[0] ?? '';
    const date = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return { ...rangeOf(dayStart(target), dayEnd(target), label.trim()), date };
}
function parseDateIntent(text, now = Date.now()) {
    const source = normalizeDigits(String(text));
    const base = now instanceof Date ? new Date(now.getTime()) : new Date(now);
    const twoWeekday = source.match(/上上(?:个)?(?:星期|礼拜|周)([一二三四五六日天])/u);
    if (twoWeekday !== null) {
        return weekdayRange(base, 2, WEEKDAY[twoWeekday[1] ?? ''] ?? 0, twoWeekday[0]);
    }
    const lastWeekday = source.match(/上(?:个)?(?:星期|礼拜|周)([一二三四五六日天])/u);
    if (lastWeekday !== null) {
        return weekdayRange(base, 1, WEEKDAY[lastWeekday[1] ?? ''] ?? 0, lastWeekday[0]);
    }
    const thisWeekday = source.match(/(?:这|本)(?:个)?(?:星期|礼拜|周)([一二三四五六日天])/u);
    if (thisWeekday !== null) {
        return weekdayRange(base, 0, WEEKDAY[thisWeekday[1] ?? ''] ?? 0, thisWeekday[0]);
    }
    const twoWeek = source.match(/上上(?:个)?(?:星期|礼拜|周)/u);
    if (twoWeek !== null)
        return weekRange(base, 2, twoWeek[0]);
    const lastWeek = source.match(/上(?:个)?(?:星期|礼拜|周)/u);
    if (lastWeek !== null)
        return weekRange(base, 1, lastWeek[0]);
    const thisWeek = source.match(/(?:这|本)(?:个)?(?:星期|礼拜|周)/u);
    if (thisWeek !== null) {
        return rangeOf(weekStart(base), dayEnd(base), thisWeek[0]);
    }
    const twoMonth = source.match(/上上(?:个)?月/u);
    if (twoMonth !== null)
        return monthRange(base, 2, twoMonth[0]);
    const lastMonth = source.match(/上(?:个)?月/u);
    if (lastMonth !== null)
        return monthRange(base, 1, lastMonth[0]);
    const absolute = absoluteDate(source, base);
    if (absolute !== undefined)
        return absolute;
    const bigBeforeYesterday = source.match(/大前天/u);
    if (bigBeforeYesterday !== null)
        return dayRange(base, -3, bigBeforeYesterday[0]);
    const beforeYesterday = source.match(/前天/u);
    if (beforeYesterday !== null)
        return dayRange(base, -2, beforeYesterday[0]);
    const yesterday = source.match(/昨天|昨日/u);
    if (yesterday !== null)
        return dayRange(base, -1, yesterday[0]);
    const today = source.match(/今天|今日/u);
    if (today !== null)
        return dayRange(base, 0, today[0]);
    const daysAgo = source.match(/(\d+)\s*天前/u);
    if (daysAgo !== null) {
        const offset = Number.parseInt(daysAgo[1] ?? '', 10);
        if (Number.isFinite(offset) && offset >= 0)
            return dayRange(base, -offset, daysAgo[0]);
    }
    return undefined;
}
function daypartSpec(text) {
    const match = text.match(/昨晚|昨夜|今早|今晨|刚才|刚刚|凌晨|清晨|早上|早晨|上午|中午|下午|傍晚|晚上|半夜/u);
    const label = match?.[0];
    if (label === undefined)
        return undefined;
    if (label === '昨晚' || label === '昨夜')
        return { name: 'night', label, startHour: 19, endHour: 24, dayOffset: -1 };
    if (label === '今早' || label === '今晨')
        return { name: 'morning', label, startHour: 6, endHour: 12 };
    if (label === '刚才' || label === '刚刚')
        return { name: 'justNow', label, startHour: 0, endHour: 0 };
    if (label === '凌晨')
        return { name: 'early', label, startHour: 0, endHour: 6 };
    if (label === '清晨')
        return { name: 'morning', label, startHour: 5, endHour: 9 };
    if (label === '早上' || label === '早晨')
        return { name: 'morning', label, startHour: 6, endHour: 12 };
    if (label === '上午')
        return { name: 'forenoon', label, startHour: 9, endHour: 12 };
    if (label === '中午')
        return { name: 'noon', label, startHour: 12, endHour: 14 };
    if (label === '下午')
        return { name: 'afternoon', label, startHour: 14, endHour: 18 };
    if (label === '傍晚')
        return { name: 'evening', label, startHour: 18, endHour: 19 };
    if (label === '晚上')
        return { name: 'night', label, startHour: 19, endHour: 24 };
    return { name: 'early', label, startHour: 0, endHour: 3 };
}
function daypartRange(intent, spec, now) {
    const nowAt = new Date(now);
    if (spec.name === 'justNow') {
        return {
            since: new Date(now - 15 * 60_000).toISOString(),
            until: new Date(now).toISOString(),
            label: spec.label,
            daypart: spec.name,
        };
    }
    const anchor = intent === undefined ? new Date(nowAt.getFullYear(), nowAt.getMonth(), nowAt.getDate()) : new Date(intent.since);
    if (intent === undefined && spec.dayOffset !== undefined)
        anchor.setDate(anchor.getDate() + spec.dayOffset);
    const start = new Date(anchor);
    start.setHours(spec.startHour, 0, 0, 0);
    const end = new Date(anchor);
    end.setHours(spec.endHour, 0, 0, 0);
    const untilMs = Math.min(end.getTime() - 1, now);
    return {
        since: start.toISOString(),
        until: new Date(Math.max(start.getTime(), untilMs)).toISOString(),
        label: intent === undefined ? spec.label : `${intent.label}${spec.label}`,
        ...(intent?.date === undefined ? {} : { date: intent.date }),
        daypart: spec.name,
    };
}
export function parseTimeIntent(text, now = Date.now()) {
    const source = normalizeDigits(String(text));
    const base = parseDateIntent(source, now);
    const spec = daypartSpec(source);
    if (spec === undefined)
        return base;
    const nowMs = now instanceof Date ? now.getTime() : now;
    return daypartRange(base, spec, nowMs);
}
export function wantsRecordByTime(text) {
    if (/聊天|对话|说过|代码|程序|项目|文件|图片|报告/u.test(text))
        return false;
    return /日记|日段|周记|随笔|那篇|这篇|篇|你写的|我写的|写的|记录/u.test(text);
}
export function wantsTalkByTime(text) {
    return /聊|聊过|聊天|对话|说过|说的|提过|提的|讲过|讲的/u.test(text) && !/日记|日段|周记|随笔/u.test(text);
}
