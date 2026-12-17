export const CUES_VERSION = 1;
export const CUE_MAX_COUNT = 12;
export const CUE_MIN_CHARS = 2;
export const CUE_MAX_CHARS = 6;
export const GENERIC_CUES = new Set([
    '聊天', '对话', '说话', '事情', '东西', '心情', '记录', '内容',
    '今天', '昨天', '早上', '晚上', '一天', '时间',
]);
const BAD_CHAR = /[\s\p{P}\p{S}]/u;
function cueLength(text) {
    return Array.from(text).length;
}
export function cleanCues(value) {
    if (!Array.isArray(value))
        return [];
    const out = [];
    const seen = new Set();
    for (const item of value) {
        if (typeof item !== 'string')
            continue;
        const text = item.trim();
        if (text === '' || seen.has(text) || GENERIC_CUES.has(text))
            continue;
        if (BAD_CHAR.test(text))
            continue;
        const length = cueLength(text);
        if (length < CUE_MIN_CHARS || length > CUE_MAX_CHARS)
            continue;
        seen.add(text);
        out.push(text);
        if (out.length >= CUE_MAX_COUNT)
            break;
    }
    return out;
}
export function dayCuesOfEntry(entry) {
    const sections = Array.isArray(entry?.sections) ? entry.sections : [];
    return cleanCues(sections.flatMap((section) => (Array.isArray(section.cues) ? section.cues : [])));
}
export function cuePartsOfDay(entry) {
    const parts = [];
    const sections = Array.isArray(entry.sections) ? entry.sections : [];
    for (const section of sections) {
        const id = typeof section.id === 'string' ? section.id.trim() : '';
        const cues = cleanCues(section.cues);
        if (id === '' || cues.length === 0)
            continue;
        parts.push({ part: id, cues });
    }
    return parts;
}
export function dayVectorText(body) {
    if (typeof body !== 'object' || body === null)
        return '';
    const entry = body;
    const headline = typeof entry.headline === 'string' ? entry.headline.trim() : '';
    const lines = [];
    if (headline !== '')
        lines.push(headline);
    const sections = Array.isArray(entry.sections) ? entry.sections : [];
    for (const raw of sections) {
        if (typeof raw !== 'object' || raw === null)
            continue;
        const section = raw;
        const title = typeof section.title === 'string' ? section.title.trim() : '';
        const summary = typeof section.summary === 'string' ? section.summary.trim() : '';
        const cues = cleanCues(section.cues);
        const block = [
            ...(title === '' ? [] : [title]),
            ...(summary === '' ? [] : [summary]),
            ...(cues.length === 0 ? [] : [cues.join(' ')]),
        ].join('\n');
        if (block !== '')
            lines.push(block);
    }
    return lines.join('\n');
}
export function pickGenericCues(sectionsCues, maxRatio = 0.15, minSections = 20) {
    const lists = sectionsCues.map((cues) => cleanCues(cues)).filter((cues) => cues.length > 0);
    if (lists.length < minSections)
        return new Set();
    const counts = new Map();
    for (const cues of lists) {
        for (const cue of cues)
            counts.set(cue, (counts.get(cue) ?? 0) + 1);
    }
    const out = new Set();
    for (const [cue, count] of counts) {
        if (count / lists.length > maxRatio)
            out.add(cue);
    }
    return out;
}
