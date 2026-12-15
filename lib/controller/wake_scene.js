import { elapsedPhrase, localClock, localDay, localStamp } from '../core/time.js';
function clip(text, max) {
    const flat = text.replace(/\s+/gu, ' ').trim();
    return flat.length <= max ? flat : `${flat.slice(0, max)}…`;
}
function quote(text, max) {
    const flat = clip(text, max);
    return flat === '' ? '' : `「${flat}」`;
}
function saidSuffix(entry, now) {
    if (entry.saidAt === undefined)
        return '';
    const ago = elapsedPhrase(entry.saidAt, now).trim();
    const times = entry.saidTimes ?? 1;
    return ago === '' ? ` · 提过 ${times} 次` : ` · 提过 ${times} 次（最近 ${ago}）`;
}
function boardLines(board) {
    const rows = [];
    const by = (state) => board.filter((row) => row.state === state);
    const active = by('active');
    const done = by('done');
    const waiting = by('waiting');
    const inbox = by('inbox');
    if (active.length > 0) {
        rows.push(`  手上：${active.slice(0, 2).map((row) => clip(row.text, 40)).join('；')}${active.length > 2 ? `；还有 ${active.length - 2} 件` : ''}`);
    }
    if (done.length > 0) {
        rows.push(`  刚完成：${done.slice(0, 2).map((row) => clip(row.text, 40)).join('；')}`);
    }
    if (waiting.length > 0) {
        rows.push(`  等回看：${waiting.slice(0, 2).map((row) => {
            const next = row.nextReviewAt === undefined ? '' : `（到 ${localStamp(row.nextReviewAt)}）`;
            return `${clip(row.text, 40)}${next}`;
        }).join('；')}`);
    }
    if (inbox.length > 0) {
        rows.push(`  待接管：${inbox.length} 条；最前一条 ${clip(inbox[0]?.text ?? '', 48)}`);
    }
    return rows.length === 0 ? ['  空着。'] : rows;
}
export function buildMomentScene(input) {
    const { page, facts, now, hasSpeak, hasThink } = input;
    const lines = [
        '【这是你的时间，不是回话】',
        `现在是 ${localStamp(new Date(now).toISOString())}。`,
    ];
    if (facts.lastTalkAt === undefined) {
        lines.push('还没有人说过话。');
    }
    else {
        const ago = elapsedPhrase(facts.lastTalkAt, now).trim();
        lines.push(`距上次说话${ago === '' ? '：刚说过' : `：${ago}`}。`);
    }
    if (facts.lastUser !== undefined) {
        const ago = elapsedPhrase(facts.lastUser.at, now).trim();
        const when = ago === '' ? localClock(facts.lastUser.at) : `${localClock(facts.lastUser.at)} · ${ago}`;
        lines.push(`他最后一句（${when}）：${quote(facts.lastUser.text, 80)}`);
    }
    else {
        lines.push('他还没留下过一句。');
    }
    if (facts.lastEntry?.role === 'persona')
        lines.push('最后一句是你说的。');
    if (facts.lastSpokeAt !== undefined) {
        const ago = elapsedPhrase(facts.lastSpokeAt, now).trim();
        lines.push(`你上次主动${ago === '' ? '' : `（${ago}）`}之后，${facts.repliedSinceLastSpoke === true ? '他回过。' : '他还没回。这不是催，是事实。'}`);
    }
    lines.push('', `心情：${facts.mood.length === 0 ? '说不上来。' : `${facts.mood.join('、')}。`}`, '', '【桌上】');
    if (page.entries.length === 0) {
        lines.push('  空着。');
    }
    else {
        for (const [index, entry] of page.entries.entries()) {
            const day = entry.at === '' ? '' : localDay(entry.at, now);
            const when = day === '' ? '' : `${day} · `;
            lines.push(`  ${index + 1}. [${entry.id}] ${when}${entry.label}：${clip(entry.text, 90)}${saidSuffix(entry, now)}`);
        }
    }
    const seeds = facts.seeds;
    if (seeds !== undefined) {
        lines.push('', '【你手头】');
        lines.push(`  一条种子：${quote(seeds.a, 70)}`);
        if (seeds.b !== undefined)
            lines.push(`  又一条：${quote(seeds.b, 70)}`);
        lines.push('  可以顺着想，也可以不碰。');
    }
    lines.push('', '【生活板】', ...boardLines(facts.board), '');
    if (input.speakCoolingUntil !== undefined) {
        lines.push(`【这一拍先不开口】上次主动之后他还没回；${localClock(new Date(input.speakCoolingUntil).toISOString())} 前先不叠话。` +
            '不是你不能说，是节奏先停一下；可以想，也可以什么都不做。', '');
    }
    lines.push('【出口】');
    if (hasSpeak) {
        lines.push('- speak：说就说，1–2 句；不提问（待确认项除外）。用了桌上哪条，在 source 里抄它的编号；没用到素材就不写。');
    }
    if (hasThink) {
        lines.push('- think：只想不说。action 写 silent，把想到的写进 mind（kind 用 thought 或 imagine，weight 3–5；真有出处才写 grounded:true），不要写 messages。');
    }
    lines.push('- silent：什么都不做。action 写 silent，mind 也不写。');
    if (hasSpeak && hasThink)
        lines.push('  三选一：说、想、或都不做。');
    else if (hasSpeak)
        lines.push('  二选一：说，或不做。');
    else if (hasThink)
        lines.push('  二选一：想，或不做。');
    lines.push('', '【说之前】', '事实只能来自上面的事实、桌上、生活板。记不清就说记不清；拿不准就写成感受、猜测、想象，不要把没根据的事说成事实。', '可以提很久以前的事，也可以只说眼前。', '上面是你最近的事，挑一件你真有新话可说的；同一件事别反复拿出来说——提过几遍的，除非这一层是新的，别再用它起头。');
    return lines;
}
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
