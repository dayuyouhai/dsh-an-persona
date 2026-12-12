import { localDay } from '../core/time.js';
export function buildImagineScene(seeds, mode) {
    const second = seeds.b;
    return [
        '【场景】我刚才没说话。脑子里忽然浮起一件事' + (second === undefined ? '：' : '、又浮起另一件事：'),
        `  「${seeds.a}」`,
        ...(second === undefined ? [] : [`  「${second}」`]),
        second === undefined
            ? '  顺着它往下想：还能想到什么、能牵出什么？不用着边，想到哪算哪。'
            : '  顺着它们各自往下想：这件事能想到什么，那件事又能想到什么？有牵连就顺着牵连多想几步；别合成一件。',
        '【可以】随便想，往远处想，不用有用；想不出来就放着。',
        ...(mode === 'think'
            ? ['【只留给自己】这是我自己脑子里的思绪，不是要说的话；把想到的写进 mind（kind 用 imagine，why/seed 写清是哪件事引出的），这一轮 silent，不要写 messages。']
            : ['【要说的话】把你想到的说一句给我听，先说「我刚刚突然想到」，别当成事实；说不出来就沉默。']),
    ];
}
export function pickLastScene(messages) {
    let hisIndex = -1;
    for (let index = messages.length - 1; index >= 0; index -= 1) {
        if (messages[index]?.role === 'user') {
            hisIndex = index;
            break;
        }
    }
    if (hisIndex < 0)
        return undefined;
    const hisEntry = messages[hisIndex];
    const his = hisEntry?.text.trim();
    const next = messages[hisIndex + 1];
    const mine = next !== undefined && next.role === 'persona' && next.src !== 'wake' ? next.text.trim() : undefined;
    const at = hisEntry?.at;
    return {
        ...(his === undefined || his === '' ? {} : { his }),
        ...(mine === undefined || mine === '' ? {} : { mine }),
        ...(at === undefined || at === '' ? {} : { at }),
    };
}
export function buildSharePageScene(page, now) {
    const lines = page.entries.map((entry, index) => {
        const day = localDay(entry.at, now);
        const when = day === '' ? '' : `${day} · `;
        return `  ${index + 1}. [${entry.id}] ${when}${entry.label} · ${entry.text}`;
    });
    if (lines.length === 0)
        return [];
    return [
        '【这次不是回话】',
        '这是你现在心里的一页。想说就说，不想说就 silent；也可以只想不说。',
        '',
        '【桌上】',
        ...lines,
        '',
        '【出口】',
        '- speak：挑一条或几条，1–2 句；不提问（待确认项除外）。action 写 "speak"，messages 写你要说的话。',
        '- think：只想不说，action 写 "silent"，把想到的写进 mind，不要写 messages。',
        '- silent：什么都不做，action 写 "silent"，mind 也不写。',
        '- 用了桌上哪一条，就在 source 里抄它的编号（如 event:abc）；没用到素材可以不写。',
        '',
        '【事实】只说桌上写着的。记不清就说不清，不补细节。',
    ];
}
