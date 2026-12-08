import { queryTokens } from './db/text.js';
const HARD = /[什么怎吗呢吧我你他的了是有过这那个们还就又都也很大太说做把被给对能会要想在到和与着得地没不要如果因所而]/u;
export function contentBigrams(text) {
    return queryTokens(text).filter((token) => !HARD.test(token));
}
const SYNONYMS = [
    [/茶/u, ['茉莉', '铁观音', '岩茶', '喝茶']],
    [/睡/u, ['裸睡', '焐被窝', '光着睡']],
    [/照片|形象/u, ['形象图', '三张照片']],
    [/杯/u, ['杯子']],
    [/晕/u, ['头晕']],
    [/插件|开发/u, ['插件', '改插件']],
    [/风景/u, ['看风景']],
    [/揉背|揉腰|揉肩/u, ['揉背', '揉腰']],
];
export function expandTerms(text) {
    const out = new Set();
    for (const [pattern, words] of SYNONYMS) {
        if (!pattern.test(text))
            continue;
        for (const word of words)
            out.add(word);
    }
    return [...out];
}
