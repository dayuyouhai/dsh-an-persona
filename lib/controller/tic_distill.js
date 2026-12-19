import { block } from '../llm/prompt_blocks.js';
import { LEARN_ERROR } from '../core/learn.js';
export const MAX_TIC_MATERIAL_CHARS = 20_000;
export const MAX_TIC_DRAFTS = 5;
export const TIC_SYSTEM = [
    '你在从一份材料里认一个人说话时的口头禅，不是写摘要，也不是学知识。',
    '只认材料里指定的那个人。旁白、作者、别人的引述都不算；分不清是谁说的，就 skip。',
    '口头禅是那个人反复出现的短词、句式、起手/收尾；一次性的句子不算。',
    '每条写三样：text（原话或最小短语，不超过20字）、when（他什么时候会这么说，不超过30字）、evidence（材料里的一句原话，不超过60字）。',
    '不要收脏话、攻击、性暗示、对主人的称呼；不要编材料里没有的话。',
    '宁少勿滥，最多 5 条；证据不够就 skip，不要为了交差凑数。',
    '',
    '只输出一个 JSON 对象，不要代码块、不要解释。两种形态：',
    '{"tics":[{"text":"行","when":"答应下来时","evidence":"行，我去办"}]}',
    '{"skip":true,"why":"一句话说明为什么没认出来"}',
].join('\n');
function flat(value, max) {
    if (typeof value !== 'string')
        return undefined;
    const text = value.replace(/\s+/gu, ' ').trim();
    return text === '' ? undefined : text.slice(0, max);
}
function jsonSlice(raw) {
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    return start === -1 || end <= start ? undefined : raw.slice(start, end + 1);
}
export function parseTicDistilled(raw) {
    const slice = jsonSlice(raw);
    if (slice === undefined)
        return { kind: 'error', code: LEARN_ERROR.unparseable, message: '输出里没有 JSON 对象', raw };
    let data;
    try {
        data = JSON.parse(slice);
    }
    catch {
        return { kind: 'error', code: LEARN_ERROR.unparseable, message: '模型输出不是合法 JSON', raw };
    }
    if (typeof data !== 'object' || data === null) {
        return { kind: 'error', code: LEARN_ERROR.unparseable, message: '输出不是对象', raw };
    }
    const record = data;
    if (record['skip'] === true) {
        return { kind: 'skip', why: flat(record['why'], 120) ?? '材料里没有可认的口头禅', raw };
    }
    const rows = Array.isArray(record['tics']) ? record['tics'] : [];
    const drafts = [];
    for (const row of rows) {
        if (typeof row !== 'object' || row === null)
            continue;
        const item = row;
        const text = flat(item['text'] ?? item['phrase'], 30);
        if (text === undefined)
            continue;
        const when = flat(item['when'], 40) ?? '说话时';
        const evidence = flat(item['evidence'], 80);
        drafts.push({ text, when, ...(evidence === undefined ? {} : { evidence }) });
        if (drafts.length >= MAX_TIC_DRAFTS)
            break;
    }
    if (drafts.length === 0) {
        return { kind: 'skip', why: '模型没有给出可用的口头禅', raw };
    }
    return { kind: 'keep', drafts, raw };
}
export function buildTicPrompt(material, voice, context = {}) {
    const clipped = material.text.slice(0, MAX_TIC_MATERIAL_CHARS);
    const who = (voice ?? '').trim();
    const focus = (material.focus ?? '').trim();
    const existing = (context.existing ?? []).map((item) => item.trim()).filter((item) => item !== '');
    const sourceLine = material.kind === 'search'
        ? `关键词「${material.name}」的搜索结果，共 ${material.sourceCount ?? 0} 条来源（已拼成一份材料）`
        : material.kind === 'local'
            ? `从自己选的文件夹里挑的文件：${material.name}`
            : material.kind === 'url'
                ? `网页：${material.name}`
                : material.kind === 'attachment'
                    ? `他发来的文件：${material.name}`
                    : '他从对话里挑出来的一段话';
    return {
        system: TIC_SYSTEM,
        blocks: [
            block('tic.material', [
                `【来源】${sourceLine}`,
                `【学谁的口癖】${who === '' ? '材料里最主要的说话人；分不清就 skip' : who}`,
                ...(focus === '' ? [] : [`【为什么想学】${focus}`]),
                '【材料正文】',
                clipped,
            ].join('\n')),
            ...(existing.length === 0 ? [] : [block('tic.existing', `【已有口头禅，别重复】${existing.join('、')}`)]),
            block('tic.prompt', '只输出一个 JSON 对象，不要代码块、不要解释。'),
        ],
    };
}
export async function distillTic(infer, scope, material, voice, context = {}, onTrace) {
    const prompt = buildTicPrompt(material, voice, context);
    const startedAt = Date.now();
    let traced = false;
    const emitTrace = (trace) => {
        if (traced)
            return;
        traced = true;
        try {
            onTrace?.({ material: material.name, ms: Date.now() - startedAt, ...trace });
        }
        catch {
        }
    };
    let result;
    try {
        result = await infer.run({
            purpose: 'tic',
            scope,
            systemBlocks: [block('tic.system', prompt.system)],
            blocks: prompt.blocks,
            temperature: 0.2,
        });
    }
    catch (error) {
        emitTrace({ system: prompt.system, user: '', raw: '', reasoning: '' });
        return {
            kind: 'error',
            code: LEARN_ERROR.noModel,
            message: `口头禅蒸馏调用失败：${error instanceof Error ? error.message : String(error)}`,
        };
    }
    if (!result.ok) {
        emitTrace({ system: result.system, user: result.user, raw: '', reasoning: '' });
        if (result.reason === 'no-model') {
            return { kind: 'error', code: LEARN_ERROR.noModel, message: '没有可用的模型' };
        }
        return { kind: 'error', code: LEARN_ERROR.busy, message: '模型队列已满，本次未蒸馏' };
    }
    emitTrace({
        system: result.system,
        user: result.user,
        raw: result.text,
        reasoning: result.reasoning,
        ...(result.model === '' ? {} : { model: result.model }),
    });
    const parsed = parseTicDistilled(result.text);
    return { ...parsed, ...(result.model === '' ? {} : { model: result.model }) };
}
