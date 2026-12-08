import { localDateKey } from '../core/time.js';
import { contentBigrams } from './expand.js';
import { expressionOf } from './db/text.js';
const MAX_WORDS = 3;
const MAX_CANDIDATES = 12;
const COMMON_CAP = 200;
const BREAK = /[^\u4e00-\u9fa5A-Za-z0-9]+|[什么怎吗呢吧我你他的了是有过这那个们还就又都也很大太说做把被给对能会要想在到和与着得地没不要如果因所而]/gu;
const HAN = /[\u4e00-\u9fa5]/u;
function candidatesOf(text) {
    const words = [];
    const chunks = new Set();
    const seen = new Set();
    const push = (word, chunk) => {
        if (word.length < 2 || word.length > 8)
            return;
        if (HAN.test(word) && contentBigrams(word).length < word.length - 1)
            return;
        if (chunk)
            chunks.add(word);
        if (seen.has(word))
            return;
        seen.add(word);
        words.push(word);
    };
    const runs = text.split(BREAK).map((one) => one.trim()).filter((one) => one !== '');
    for (const run of runs) {
        if (!HAN.test(run))
            push(run.toLowerCase(), true);
        else if (run.length <= 8)
            push(run, true);
    }
    for (const run of runs) {
        if (!HAN.test(run))
            continue;
        for (const size of [4, 3, 2]) {
            if (size >= run.length)
                continue;
            for (let at = 0; at + size <= run.length; at += 1)
                push(run.slice(at, at + size), false);
        }
    }
    return { words: words.slice(0, MAX_CANDIDATES), chunks };
}
function countsOf(records, words, personId) {
    const out = new Map();
    if (words.length === 0)
        return out;
    const tokens = [...new Set(words.flatMap((word) => contentBigrams(word)))];
    const expression = expressionOf(tokens)?.loose;
    if (expression === undefined)
        return out;
    const columns = words
        .map((_word, index) => `SUM(instr(r.body, ?) > 0) AS c${index}, min(CASE WHEN instr(r.body, ?) > 0 THEN r.at END) AS f${index}`)
        .join(', ');
    const params = [];
    for (const word of words)
        params.push(word, word);
    params.push(expression, personId);
    try {
        const row = records.query(`SELECT ${columns}
         FROM records_fts f JOIN records r ON r.rid = f.rid
        WHERE records_fts MATCH ? AND r.kind = 'chat' AND r.person_id = ?
          AND json_extract(r.body, '$.role') = 'user'`, params)[0];
        words.forEach((word, index) => {
            const first = typeof row?.[`f${index}`] === 'string' ? row[`f${index}`] : '';
            out.set(word, {
                word,
                count: Number(row?.[`c${index}`] ?? 0),
                firstDay: first === '' ? '' : localDateKey(first),
            });
        });
    }
    catch {
        for (const word of words)
            out.set(word, { word, count: 0, firstDay: '' });
    }
    return out;
}
export function ownWordReport(records, text, personId) {
    const { words: candidates, chunks } = candidatesOf(text);
    const stats = countsOf(records, candidates, personId);
    const found = [...stats.values()].filter((stat) => stat.count >= 2 && stat.count <= COMMON_CAP);
    const top = found.reduce((max, stat) => Math.max(max, stat.count), 0);
    found.sort((left, right) => {
        const leftLong = left.count >= top * 0.5 ? left.word.length : 0;
        const rightLong = right.count >= top * 0.5 ? right.word.length : 0;
        return rightLong - leftLong || right.count - left.count;
    });
    const kept = [];
    for (const stat of found) {
        if (kept.some((one) => one.word.includes(stat.word) || stat.word.includes(one.word)))
            continue;
        kept.push(stat);
        if (kept.length >= MAX_WORDS)
            break;
    }
    const covered = (word) => kept.some((one) => one.word.includes(word) || word.includes(one.word));
    const unspoken = [...chunks].filter((word) => !covered(word) && (stats.get(word)?.count ?? 0) === 0).length;
    return { words: kept, unspoken };
}
