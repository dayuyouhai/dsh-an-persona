const TERM_NAMES = [
    '春分', '清明', '谷雨', '立夏', '小满', '芒种',
    '夏至', '小暑', '大暑', '立秋', '处暑', '白露',
    '秋分', '寒露', '霜降', '立冬', '小雪', '大雪',
    '冬至', '小寒', '大寒', '立春', '雨水', '惊蛰',
];
const TERM_SEASONS = [
    '春', '春', '春', '夏', '夏', '夏',
    '夏', '夏', '夏', '秋', '秋', '秋',
    '秋', '秋', '秋', '冬', '冬', '冬',
    '冬', '冬', '冬', '春', '春', '春',
];
const LUNAR_MONTHS = [
    '正月', '二月', '三月', '四月', '五月', '六月',
    '七月', '八月', '九月', '十月', '十一月', '十二月',
];
const LUNAR_DAYS = [
    '初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
    '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
    '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十',
];
const LUNAR_FESTIVALS = {
    '1-1': '春节',
    '1-15': '元宵节',
    '2-2': '龙抬头',
    '5-5': '端午节',
    '7-7': '七夕节',
    '7-15': '中元节',
    '8-15': '中秋节',
    '9-9': '重阳节',
    '12-8': '腊八节',
    '12-23': '小年',
};
const SOLAR_FESTIVALS = {
    '1-1': '元旦',
    '2-14': '情人节',
    '3-8': '妇女节',
    '3-12': '植树节',
    '4-1': '愚人节',
    '5-1': '劳动节',
    '5-4': '青年节',
    '6-1': '儿童节',
    '7-1': '建党节',
    '8-1': '建军节',
    '9-10': '教师节',
    '10-1': '国庆节',
    '10-31': '万圣节',
    '12-24': '平安夜',
    '12-25': '圣诞节',
};
const INTERNATIONAL_FESTIVALS = new Set(['情人节', '万圣节', '平安夜', '圣诞节']);
function solarLongitude(at) {
    const century = (at / 86_400_000 + 2_440_587.5 - 2_451_545) / 36_525;
    const rad = Math.PI / 180;
    const meanLongitude = 280.46646 + 36_000.76983 * century + 0.0003032 * century * century;
    const meanAnomaly = (357.52911 + 35_999.05029 * century - 0.0001537 * century * century) * rad;
    const center = (1.914602 - 0.004817 * century - 0.000014 * century * century) * Math.sin(meanAnomaly) +
        (0.019993 - 0.000101 * century) * Math.sin(2 * meanAnomaly) +
        0.000289 * Math.sin(3 * meanAnomaly);
    const omega = (125.04 - 1934.136 * century) * rad;
    const apparent = meanLongitude + center - 0.00569 - 0.00478 * Math.sin(omega);
    return ((apparent % 360) + 360) % 360;
}
function termIndex(at) {
    const d = new Date(at);
    const end = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999).getTime();
    return Math.floor(solarLongitude(end) / 15) % 24;
}
export function solarTerm(at) {
    return TERM_NAMES[termIndex(at)] ?? '';
}
export function seasonOf(at) {
    return TERM_SEASONS[termIndex(at)] ?? '';
}
let lunarFormat;
let lunarAvailable;
function chineseCalendar() {
    if (lunarAvailable === undefined) {
        const candidate = new Intl.DateTimeFormat('en-u-ca-chinese', {
            year: 'numeric',
            month: 'numeric',
            day: 'numeric',
        });
        const parts = candidate.formatToParts(new Date(2026, 1, 17));
        const month = partNumber(parts, 'month');
        const day = partNumber(parts, 'day');
        lunarAvailable = month !== undefined && month.value === 1 && day !== undefined && day.value === 1;
        if (lunarAvailable)
            lunarFormat = candidate;
    }
    return lunarAvailable === true ? lunarFormat : undefined;
}
function partNumber(parts, type) {
    const text = parts.find((part) => part.type === type)?.value ?? '';
    const leap = text.endsWith('bis');
    const value = Number.parseInt(leap ? text.slice(0, -3) : text, 10);
    return Number.isFinite(value) ? { value, leap } : undefined;
}
function lunarDate(at) {
    const formatter = chineseCalendar();
    if (formatter === undefined)
        return undefined;
    const d = new Date(at);
    const noon = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
    const parts = formatter.formatToParts(noon);
    const month = partNumber(parts, 'month');
    const day = partNumber(parts, 'day');
    if (month === undefined || day === undefined)
        return undefined;
    return { month: month.value, day: day.value, leap: month.leap };
}
export function lunarLabel(at) {
    const lunar = lunarDate(at);
    if (lunar === undefined)
        return '';
    const month = LUNAR_MONTHS[lunar.month - 1];
    const day = LUNAR_DAYS[lunar.day - 1];
    if (month === undefined || day === undefined)
        return '';
    return `${lunar.leap ? '闰' : ''}${month}${day}`;
}
function dayShift(at, offset) {
    const d = new Date(at);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset).getTime();
}
function isLunarNewYearsEve(at) {
    const today = lunarDate(at);
    if (today === undefined || today.leap || today.month !== 12)
        return false;
    const tomorrow = lunarDate(dayShift(at, 1));
    return tomorrow !== undefined && !tomorrow.leap && tomorrow.month === 1 && tomorrow.day === 1;
}
function floatingFestivals(d) {
    const month = d.getMonth() + 1;
    const weekday = d.getDay();
    const nth = Math.ceil(d.getDate() / 7);
    if (month === 5 && weekday === 0 && nth === 2)
        return ['母亲节'];
    if (month === 6 && weekday === 0 && nth === 3)
        return ['父亲节'];
    if (month === 11 && weekday === 4 && nth === 4)
        return ['感恩节'];
    return [];
}
function festivalsOn(at) {
    const list = [];
    const lunar = lunarDate(at);
    if (lunar !== undefined && !lunar.leap) {
        const name = LUNAR_FESTIVALS[`${lunar.month}-${lunar.day}`];
        if (name !== undefined)
            list.push({ name, rank: 0 });
    }
    if (isLunarNewYearsEve(at))
        list.push({ name: '除夕', rank: 0 });
    const d = new Date(at);
    const solar = SOLAR_FESTIVALS[`${d.getMonth() + 1}-${d.getDate()}`];
    if (solar !== undefined)
        list.push({ name: solar, rank: INTERNATIONAL_FESTIVALS.has(solar) ? 2 : 1 });
    for (const name of floatingFestivals(d))
        list.push({ name, rank: 2 });
    return list;
}
function festivalNames(list, exclude) {
    const names = [];
    for (const item of list.sort((a, b) => a.rank - b.rank)) {
        if (item.name === exclude || names.includes(item.name))
            continue;
        names.push(item.name);
        if (names.length === 2)
            break;
    }
    return names;
}
export function festivalText(at, exclude = '') {
    const today = festivalNames(festivalsOn(at), exclude);
    if (today.length > 0)
        return today.join('、');
    const tomorrow = festivalNames(festivalsOn(dayShift(at, 1)), exclude);
    if (tomorrow.length > 0)
        return tomorrow.map((name) => `明天${name}`).join('、');
    const yesterday = festivalNames(festivalsOn(dayShift(at, -1)), exclude);
    if (yesterday.length > 0)
        return yesterday.map((name) => `昨天${name}`).join('、');
    return '';
}
export function almanacLine(at) {
    const index = termIndex(at);
    const season = TERM_SEASONS[index] ?? '';
    const term = TERM_NAMES[index] ?? '';
    const lunar = lunarLabel(at);
    return [
        season,
        term,
        lunar === '' ? '' : `农历${lunar}`,
        festivalText(at, term),
    ]
        .filter((part) => part !== '')
        .join(' · ');
}
