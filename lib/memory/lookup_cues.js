import { isQuestion, preferenceObjectOf } from './statement_ledger.js';
const FACT_MAX_CHARS = 12;
const FACT_WEIGHT = 2.5;
const STATEMENT_WEIGHT = 2.6;
const STRONG_STATEMENT_WEIGHT = 2.9;
const STRONG_STATEMENT = /当然|从不|确实|其实|就是|本来|压根|根本|几乎/u;
const SPECIFIC_MAX = 80;
const GENERIC_VERB = /^(?:吃|喝|睡|住)$/u;
const PREF_WEIGHT = 2.6;
const PREF_CUE = /喜欢|讨厌|偏好|习惯|爱/u;
const STATEMENT_CUE = /喜欢|讨厌|吃|喝|睡|住|胃|习惯|怕|过敏|忌口|不爱|不吃|饭|外卖/u;
const STATEMENT_MAX_CHARS = 40;
function isStatement(text) {
    const value = text.trim();
    if (value.length < 2 || value.length > STATEMENT_MAX_CHARS)
        return false;
    if (isQuestion(value))
        return false;
    return /我|^不|没|喜欢|讨厌|吃|喝|睡|住|怕|胃|习惯/u.test(value);
}
function headOf(cue, ftsNeedles) {
    return [...ftsNeedles]
        .filter((needle) => cue.test(needle) && !isQuestion(needle))
        .sort((left, right) => left.length - right.length)[0];
}
export function cueChannelsFor(needle, rows, ftsNeedles) {
    const channels = [];
    const facts = rows.filter((row) => {
        const text = row.text.trim();
        return row.role === 'user' && text !== '' && text !== needle.trim() && text.length <= FACT_MAX_CHARS && !isQuestion(text);
    });
    if (facts.length > 0)
        channels.push({ name: `fact:${needle}`, items: facts, weight: FACT_WEIGHT });
    const statementHead = headOf(STATEMENT_CUE, ftsNeedles);
    const statementForNeedle = needle === statementHead ||
        (STATEMENT_CUE.test(needle) && !isQuestion(needle) && !GENERIC_VERB.test(needle) && rows.length <= SPECIFIC_MAX);
    const statements = statementForNeedle
        ? rows.filter((row) => {
            const text = row.text.trim();
            return row.role === 'user' && text.length > FACT_MAX_CHARS && isStatement(text);
        })
        : [];
    if (statements.length > 0) {
        channels.push({ name: `stmt:${needle}`, items: statements, weight: STATEMENT_WEIGHT });
        const strong = statements.filter((row) => STRONG_STATEMENT.test(row.text));
        if (strong.length > 0)
            channels.push({ name: `stmt-strong:${needle}`, items: strong, weight: STRONG_STATEMENT_WEIGHT });
    }
    if (needle === headOf(PREF_CUE, ftsNeedles)) {
        const prefs = rows
            .filter((row) => row.role === 'user' && preferenceObjectOf(row.text) !== '')
            .sort((left, right) => {
            const count = (text) => (text.match(/喜欢|爱|讨厌|不喜欢/gu) ?? []).length;
            return count(right.text) - count(left.text) || right.at.localeCompare(left.at);
        });
        if (prefs.length > 0)
            channels.push({ name: `pref:${needle}`, items: prefs, weight: PREF_WEIGHT });
    }
    return channels;
}
