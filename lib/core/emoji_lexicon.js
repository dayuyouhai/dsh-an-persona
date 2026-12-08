export const EMOJI_LEXICON = [
    { key: '😊', meaning: '真诚的亲和、缓和', misread: '敷衍的客服笑' },
    { key: '🙂', meaning: '礼貌但有距离，常带无语、阴阳感', misread: '热情开心' },
    { key: '😄', meaning: '真的开心、笑', misread: '嘲讽' },
    { key: '😅', meaning: '尴尬、自嘲、缓和气氛', misread: '真的很开心' },
    { key: '🙃', meaning: '无奈、反讽、自嘲', misread: '真诚的笑' },
    { key: '😏', meaning: '得意、调侃、暧昧', misread: '真诚友善' },
    { key: '🥺', meaning: '示弱、请求、心软', misread: '单纯难过' },
    { key: '😂', meaning: '觉得好笑、笑到流泪；也可能是嘲笑，看对象' },
    { key: '😭', meaning: '夸张的难过、感动；不一定真哭' },
    { key: '😔', meaning: '低落、失望、自责', misread: '生气' },
    { key: '😢', meaning: '难过、委屈', misread: '撒娇' },
    { key: '🤔', meaning: '思考、怀疑、斟酌', misread: '拒绝' },
    { key: '😮', meaning: '惊讶、没想到', misread: '害怕' },
    { key: '👀', meaning: '关注、等后续、吃瓜', misread: '监视' },
    { key: '👍', meaning: '赞成、收到、认可', misread: '敷衍' },
    { key: '🙏', meaning: '感谢或拜托；看句子是求还是谢' },
    { key: '🎉', meaning: '庆祝、好消息；坏消息别用' },
    { key: '❤️', meaning: '亲近、喜欢；关系不到别用' },
    { key: '🙄', meaning: '无语、翻白眼、嫌弃' },
    { key: '🤗', meaning: '抱抱、安慰、欢迎', misread: '调情' },
    { key: '💔', meaning: '受伤、心碎、失望', misread: '玩笑' },
    { key: '🤷', meaning: '不知道、摊手、无奈', misread: '拒绝沟通' },
    { key: '[QQ表情：微笑]', meaning: '礼貌笑、可能有距离', misread: '一定很开心' },
    { key: '[QQ表情：得意]', meaning: '小骄傲、嘚瑟；对方认真时可能是挑衅' },
    { key: '[QQ表情：白眼]', meaning: '无语、嫌弃；只有亲近关系才适合接' },
    { key: '[QQ表情：捂脸]', meaning: '没眼看、自嘲、尴尬' },
    { key: '[QQ表情：呵呵哒]', meaning: '冷笑、敷衍', misread: '友好' },
    { key: '[QQ表情：比心]', meaning: '亲近、感谢；关系不到别用' },
    { key: '[QQ表情：流汗]', meaning: '尴尬、无奈、不知道怎么接' },
    { key: '[QQ表情：面无表情]', meaning: '冷淡、无语、不置可否' },
];
export function emojiLexiconText() {
    const lines = [
        '【表情释义】以下按中文聊天的常见读法解释，不是绝对定义；反讽或关系不同时可能反过来。',
        ...EMOJI_LEXICON.map((entry) => {
            const tail = entry.misread === undefined ? '' : `；容易误读成${entry.misread}`;
            return `${entry.key}：${entry.meaning}${tail}。`;
        }),
        '这张表只解释含义，不规定用哪个；用不用、用几个，由当前人格和关系决定。',
    ];
    return lines.join('\n');
}
