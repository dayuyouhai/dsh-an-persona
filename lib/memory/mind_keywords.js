const KEYWORD_STOP = new Set([
    '他每', '每次', '次说', '时候', '候反', '反而', '而像', '像有', '事的',
    '这个', '那个', '什么', '怎么', '就是', '不是', '觉得', '一个', '现在',
    '还是', '真的', '可能', '已经', '因为', '所以', '但是', '如果', '然后',
    '东西', '事情', '没有', '知道', '这样', '那样', '自己', '一点', '有点',
    '其实', '反正', '估计', '应该', '可以', '不会', '不能', '这么', '那么',
    '我们', '他们', '你们', '她们', '他是', '她是', '我是', '你是', '在敷',
    '改到', '他改', '我的', '你的', '他的', '她的', '为什', '么都', '是在',
    '衍我', '候反', '是不', '的时', '改插', '到半',
]);
const SINGLE_STOP = new Set([
    '的', '了', '是', '我', '你', '他', '她', '它', '们', '在', '有', '和', '与',
    '就', '不', '也', '都', '这', '那', '个', '吗', '呢', '吧', '啊', '嗯', '哦',
    '呀', '啦', '么', '谁', '几', '很', '太', '又', '再', '还', '要', '会', '能',
    '去', '来', '说', '看', '想', '给', '把', '被', '让', '从', '到', '对', '上',
    '下', '里', '外', '中', '好', '一', '二', '三', '什', '怎', '为', '什',
]);
export function mindKeywords(text, limit = 3, minLength = 2) {
    const source = text.trim();
    if (source === '')
        return [];
    const quoted = [...source.matchAll(/[「“"]([^」”"]{2,12})[」”"]/g)].map((match) => match[1]?.trim() ?? '');
    const chunks = source.match(/[\u4e00-\u9fa5]{1,4}/g) ?? [];
    const scores = new Map();
    const add = (word, score) => {
        if (word.length < minLength || word.length > 6)
            return;
        if (word.length === 1 && SINGLE_STOP.has(word))
            return;
        if (KEYWORD_STOP.has(word))
            return;
        scores.set(word, (scores.get(word) ?? 0) + score);
    };
    for (const phrase of quoted)
        add(phrase, 4);
    if (minLength <= 1) {
        for (let at = 0; at < source.length - 1; at += 1) {
            const pair = source.slice(at, at + 2);
            if (/^[\u4e00-\u9fa5]{2}$/u.test(pair))
                add(pair, 0.8);
        }
    }
    for (const chunk of chunks) {
        if (chunk.length === 1) {
            add(chunk, 1);
        }
        else if (chunk.length === 2) {
            add(chunk, 2);
        }
        else if (chunk.length === 3) {
            add(chunk.slice(0, 2), 2);
            add(chunk.slice(1), 1);
            if (minLength <= 1)
                add(chunk.slice(2), 1);
        }
        else {
            add(chunk.slice(0, 2), 1);
            add(chunk.slice(-2), 2);
            add(chunk.slice(1, 3), 1);
            if (minLength <= 1) {
                for (const ch of chunk)
                    add(ch, 1);
            }
        }
    }
    return [...scores.entries()]
        .sort((left, right) => right[1] - left[1] || right[0].length - left[0].length)
        .slice(0, limit)
        .map(([word]) => word);
}
export function queryTerms(text) {
    const source = text.trim();
    if (source === '')
        return [];
    const out = [];
    const add = (word) => {
        if (word === '' || out.includes(word))
            return;
        if (word.length === 1 && SINGLE_STOP.has(word))
            return;
        if (KEYWORD_STOP.has(word))
            return;
        out.push(word);
    };
    for (const ch of source) {
        if (/[\u4e00-\u9fa5]/u.test(ch))
            add(ch);
    }
    for (let at = 0; at < source.length - 1; at += 1) {
        const pair = source.slice(at, at + 2);
        if (/^[\u4e00-\u9fa5]{2}$/u.test(pair))
            add(pair);
    }
    return out;
}
