import { block } from '../llm/prompt_blocks.js';
import { OWNER_SCOPE } from '../core/scope.js';
const MAX_PICK = 2;
const MAX_FOCUS = 60;
const SYSTEM = [
    '你在自己选的一个文件夹里挑接下来要读的文件。',
    '优先挑你真正好奇、和最近学过的东西能接上、但还没读过的；不要挑配置、密钥、缓存、日志这类没有学习价值的文件。',
    '只能从候选文件名里挑，最多两个。',
    '每挑一篇，同时写一句「为什么是这篇」：第一人称，具体到你想从这篇补哪个缺口，不要写「感兴趣」。',
    '只输出 JSON 数组：[{"name":"文件名","focus":"为什么是这篇"}]，不要解释、不要代码块。',
].join('\n');
function cleanFocus(value) {
    if (typeof value !== 'string')
        return undefined;
    const text = value
        .replace(/^(focus|动机|理由)[:：]\s*/iu, '')
        .replace(/^["'“”‘’《》]+|["'“”‘’《》]+$/gu, '')
        .replace(/[。！？!?].*$/u, '')
        .trim()
        .slice(0, MAX_FOCUS);
    return text === '' ? undefined : text;
}
function cleanLine(value) {
    return value.trim()
        .replace(/^[-*•]\s*/u, '')
        .replace(/^\d+[.、)]\s*/u, '')
        .replace(/^["'“”‘’《》]+|["'“”‘’《》]+$/gu, '')
        .trim();
}
export function parseLocalPicks(raw, names, fallbackFocus) {
    const text = raw.replace(/```(?:json)?/giu, '').replace(/```/gu, '').trim();
    const picked = [];
    const add = (name, focus) => {
        const cleaned = cleanLine(name);
        const exact = names.find((item) => item === cleaned);
        const fuzzy = exact ?? names.find((item) => item.startsWith(cleaned) || cleaned.startsWith(item));
        if (fuzzy === undefined || picked.some((item) => item.name === fuzzy))
            return;
        picked.push({ name: fuzzy, focus: cleanFocus(focus) ?? fallbackFocus ?? `想读《${fuzzy}》，看看里面有没有能接上最近的事` });
    };
    const start = text.indexOf('[');
    const end = text.lastIndexOf(']');
    if (start >= 0 && end > start) {
        try {
            const parsed = JSON.parse(text.slice(start, end + 1));
            if (Array.isArray(parsed)) {
                for (const item of parsed) {
                    if (picked.length >= MAX_PICK)
                        break;
                    if (typeof item?.['name'] === 'string')
                        add(item['name'], typeof item['focus'] === 'string' ? item['focus'] : undefined);
                }
            }
        }
        catch {
        }
    }
    if (picked.length === 0) {
        for (const line of text.split(/\n/u)) {
            if (picked.length >= MAX_PICK)
                break;
            const cleaned = cleanLine(line);
            const hit = names.find((name) => cleaned.startsWith(name));
            if (hit === undefined)
                continue;
            const rest = cleaned
                .slice(hit.length)
                .replace(/^[\s\-–—:：|｜]+/u, '')
                .trim();
            add(hit, rest === '' ? undefined : rest);
        }
    }
    return picked.slice(0, MAX_PICK);
}
export async function pickLocalFiles(infer, folder, names, recentLearn, motive) {
    if (names.length === 0)
        return [];
    const recent = recentLearn.map((item) => item.trim()).filter((item) => item !== '').slice(0, 5);
    const why = motive?.trim() ?? '';
    const list = [
        `文件夹：${folder}`,
        ...(why === '' ? [] : ['', `这一轮为什么翻这个文件夹：${why}`]),
        '',
        '候选文件（都还没读过）：',
        ...names.map((name) => `- ${name}`),
        '',
        recent.length === 0 ? '还没有已学的主题，按你现在的好奇心挑。' : `最近学过：\n${recent.map((item) => `- ${item}`).join('\n')}`,
    ].join('\n');
    try {
        const result = await infer.run({
            purpose: 'learn_pick',
            scope: OWNER_SCOPE,
            systemBlocks: [block('learn_pick.system', SYSTEM)],
            blocks: [
                block('learn_pick.list', list),
                block('learn_pick.prompt', `最多挑 ${MAX_PICK} 个；每篇都要写 focus，只输出 JSON 数组。`),
            ],
            temperature: 0.4,
        });
        if (!result.ok)
            return undefined;
        const picked = parseLocalPicks(result.text, names, why === '' ? undefined : why);
        return picked.length === 0 ? undefined : picked;
    }
    catch {
        return undefined;
    }
}
