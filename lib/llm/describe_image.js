import { block } from './prompt_blocks.js';
const MAX_CAPTION_CHARS = 60;
const SYSTEM = [
    '你在给一张图片写备忘。只写画面里实际存在的东西：主体、动作、场景、能看清的文字。',
    '一句话，不超过 40 字，不加引号，不写"这张图片"，不评价、不抒情、不猜人物关系。',
    '如果是截图，写清是什么界面加关键内容；如果模糊或看不出内容，就写"看不清内容"。',
].join('');
export function tidyCaption(raw) {
    let text = raw.trim();
    if (text === '')
        return undefined;
    text = text.split(/\r?\n/u).map((line) => line.trim()).filter((line) => line !== '').join(' ');
    text = text.replace(/^[「『“"']+|[」』”"']+$/gu, '').trim();
    text = text.replace(/^(这张|该|此)?(图片|照片|截图|图像|画面)(中|里|上|当中)?(显示|写|是|为)?[:：,，]?\s*/u, '').trim();
    if (text === '')
        return undefined;
    return text.length > MAX_CAPTION_CHARS ? text.slice(0, MAX_CAPTION_CHARS) : text;
}
export function toImageAttachment(bytes, mime, name) {
    if (!mime.startsWith('image/'))
        return undefined;
    return {
        kind: 'image',
        name,
        mime,
        dataUrl: `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`,
    };
}
export function createImageDescriber(deps) {
    const gateway = deps.gateway;
    if (gateway === undefined)
        return undefined;
    const trace = (() => {
        const spec = block('caption.image', '');
        return { id: spec.id, name: spec.name, slot: 'parts', chars: 0 };
    })();
    return async (bytes, mime, name) => {
        const attachment = toImageAttachment(bytes, mime, name);
        if (attachment === undefined)
            return undefined;
        const admitted = await deps.admit([attachment]);
        if (!admitted.ok)
            return undefined;
        const ref = admitted.value[0];
        if (ref === undefined)
            return undefined;
        try {
            const result = await gateway.run({
                purpose: 'caption',
                systemBlocks: [block('caption.system', SYSTEM)],
                wire: {
                    id: 'caption.image',
                    messages: [{ role: 'user', content: [{ type: 'image', attachment: ref }] }],
                    trace: [trace],
                },
                temperature: 0.2,
            });
            return result.ok ? tidyCaption(result.text) : undefined;
        }
        catch {
            return undefined;
        }
    };
}
