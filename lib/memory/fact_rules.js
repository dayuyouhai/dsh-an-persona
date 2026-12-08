import { localDateKey } from '../core/time.js';
const CN_DIGITS = {
    零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4,
    五: 5, 六: 6, 七: 7, 八: 8, 九: 9,
};
export function cnNumber(raw) {
    if (raw === '')
        return '';
    if (/^\d+(?:\.\d+)?$/.test(raw))
        return String(Number(raw));
    let total = 0;
    let section = 0;
    let digit = 0;
    let saw = false;
    for (const ch of raw) {
        if (ch === '百') {
            section += (digit === 0 ? 1 : digit) * 100;
            digit = 0;
            saw = true;
        }
        else if (ch === '十') {
            section += (digit === 0 ? 1 : digit) * 10;
            digit = 0;
            saw = true;
        }
        else if (ch === '千') {
            section += (digit === 0 ? 1 : digit) * 1000;
            digit = 0;
            saw = true;
        }
        else if (ch in CN_DIGITS) {
            digit = CN_DIGITS[ch] ?? 0;
            saw = true;
        }
        else {
            return '';
        }
    }
    if (!saw)
        return '';
    total += section + digit;
    return String(total);
}
export function canonicalize(text) {
    return text
        .replace(/[０-９]/gu, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
        .replace(/[零〇一二三四五六七八九十百千]+/gu, (match) => cnNumber(match) || match);
}
export function dateTokens(text, canonical = false) {
    const source = canonical ? text : canonicalize(text);
    const out = [];
    const push = (value) => {
        if (value !== '' && !out.includes(value))
            out.push(value);
    };
    for (const match of source.matchAll(/(\d{4})[年./-](\d{1,2})[月./-](\d{1,2})[日号]?/gu)) {
        push(`${match[1]}-${Number(match[2])}-${Number(match[3])}`);
    }
    for (const match of source.matchAll(/(\d{1,2})月(?:初)?(\d{1,2})[日号]?/gu)) {
        push(`${Number(match[1])}-${Number(match[2])}`);
    }
    for (const match of source.matchAll(/(\d{1,2})[点时](\d{1,2})[分]?/gu)) {
        push(`${Number(match[1])}:${String(Number(match[2] ?? 0)).padStart(2, '0')}`);
    }
    return out;
}
export function evidenceInQuote(evidence, quote) {
    const piece = evidence.trim();
    if (piece === '')
        return false;
    return canonicalize(quote).includes(canonicalize(piece));
}
function dateKeyOf(stamp) {
    return localDateKey(stamp);
}
function yearRange(year) {
    return { from: `${year}-01-01`, to: `${year}-12-31`, kind: 'range' };
}
function monthRange(year, month) {
    const y = month === 0 ? year - 1 : year;
    const m = month === 0 ? 12 : month;
    const last = new Date(y, m, 0).getDate();
    return { from: `${y}-${String(m).padStart(2, '0')}-01`, to: `${y}-${String(m).padStart(2, '0')}-${String(last).padStart(2, '0')}`, kind: 'range' };
}
const MOVE = /(?:搬到|搬去|搬来|搬家|搬迁)/u;
const LAST_YEAR = /(?:去年|上年)/u;
const YEAR_BEFORE = /前年/u;
const LAST_MONTH = /(?:上个月|上月)/u;
const PAST = /(?:以前|原来|原先|早年|小时候|之前|当年)/u;
const NOW = /(?:现在|如今|目前|今年|这个月|本月)/u;
export function timeAnchor(evidence, quoteAt) {
    const at = dateKeyOf(quoteAt);
    if (at === '')
        return { from: '', to: '', kind: 'none' };
    const text = canonicalize(evidence);
    const year = Number(at.slice(0, 4));
    const month = Number(at.slice(5, 7));
    if (MOVE.test(text)) {
        if (YEAR_BEFORE.test(text))
            return { from: `${year - 2}-01-01`, to: '', kind: 'from' };
        if (LAST_YEAR.test(text))
            return { from: `${year - 1}-01-01`, to: '', kind: 'from' };
        return { from: at, to: '', kind: 'from' };
    }
    if (YEAR_BEFORE.test(text))
        return yearRange(year - 2);
    if (LAST_YEAR.test(text))
        return yearRange(year - 1);
    if (LAST_MONTH.test(text))
        return monthRange(year, month - 1);
    if (PAST.test(text))
        return { from: '', to: at, kind: 'past' };
    if (NOW.test(text))
        return { from: at, to: '', kind: 'from' };
    return { from: at, to: '', kind: 'none' };
}
export function windowOverlap(left, right) {
    const before = (a, b, openA) => (openA || b === '' ? true : a < b);
    return before(left.from, right.to, left.from === '') && before(right.from, left.to, right.from === '');
}
export function dayBefore(date) {
    const at = Date.parse(`${date}T12:00:00`);
    if (Number.isNaN(at))
        return date;
    return localDateKey(at - 86_400_000);
}
