import { elapsedPhrase, localClock, localDay, localStamp } from '../core/time.js';
import { ZONES, ZONE_META, ZONE_SIGHTS, } from '../core/world.js';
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
function isAsk(clue) {
    return /[？?]$/u.test(clue.title);
}
function leadOf(zoneClues, idle) {
    if (zoneClues.length === 0)
        return undefined;
    if (idle) {
        const ask = zoneClues.find((clue) => isAsk(clue) && clue.exploredAt === undefined);
        if (ask !== undefined)
            return ask;
    }
    return zoneClues.find((clue) => clue.exploredAt === undefined) ?? zoneClues[0];
}
function visibleClues(island, mode) {
    if (mode === 'wake' && island.due)
        return island.clues;
    const idleZones = new Set((island.taste.idle ?? []).map((item) => item.zone));
    const byZone = new Map();
    for (const clue of island.clues) {
        const list = byZone.get(clue.zone) ?? [];
        list.push(clue);
        byZone.set(clue.zone, list);
    }
    const out = [];
    for (const zone of ZONES) {
        const list = byZone.get(zone);
        if (list === undefined || list.length === 0)
            continue;
        if (mode === 'chat' && island.zone === zone) {
            out.push(...list);
            continue;
        }
        const lead = leadOf(list, idleZones.has(zone));
        if (lead !== undefined)
            out.push(lead);
    }
    return out;
}
function sightLine() {
    return ZONES.map((zone) => `${ZONE_META[zone].name} ${ZONE_SIGHTS[zone].join('、')}`).join('；');
}
export function islandLines(island, options = {}) {
    const rows = [''];
    const mode = options.mode ?? 'wake';
    const planLines = options.planLines ?? [];
    if (options.hereLines === undefined && planLines.length === 0) {
        rows.push(`  【你此刻】${island.here.length === 0 ? '还没写下在哪。' : island.here.join('；')}`);
    }
    else {
        const here = options.hereLines === undefined
            ? island.here
            : options.hereLines.map((line) => line.trim()).filter((line) => line !== '');
        rows.push('  【你此刻】');
        if (here.length === 0 && planLines.length === 0)
            rows.push('  还没写下在哪。');
        else {
            for (const line of here)
                rows.push(`  ${line}`);
            for (const line of planLines)
                rows.push(`  ${line}`);
        }
    }
    if (island.walked.length > 0)
        rows.push(`  今天走过：${island.walked.join(' → ')}`);
    rows.push('', '  【岛上六区·今天的岛景】（是线索，不是安排）');
    for (const clue of visibleClues(island, mode)) {
        const mark = clue.exploredAt === undefined ? '（没看过）' : '（看过）';
        rows.push(`  [${clue.id}] ${clue.icon} ${clue.zoneName}·${clue.label}「${clue.title}」——${clue.text}${mark}`);
    }
    if (mode === 'wake' && island.news.length > 0) {
        rows.push('', '  【今日新闻】（每天预取的线索，不是你搜的；只是线索，不是安排）');
        for (const [index, item] of island.news.entries())
            rows.push(`  ${index + 1}. ${clip(item.title, 40)} —— ${item.source}`);
    }
    const liked = [];
    if (island.taste.zones.length > 0)
        liked.push(`常去：${island.taste.zones.map((item) => item.name).join('、')}`);
    if (island.taste.actions.length > 0)
        liked.push(`爱做：${island.taste.actions.join('、')}`);
    if (island.taste.topics.length > 0)
        liked.push(`最近在看：${island.taste.topics.join('、')}`);
    if (island.taste.hint !== undefined && liked.length === 0)
        liked.push(island.taste.hint);
    if (liked.length > 0)
        rows.push('', `  【你最近喜欢的】（只是倾向，会随时间变；不是安排）${liked.join('；')}`);
    const idle = island.taste.idle ?? [];
    if (idle.length > 0) {
        const items = idle.map((item) => (item.days === null ? `${item.name}还没去过` : `${item.name} ${item.days} 天`));
        rows.push('', `  【很久没去】（只是事实，不是安排）${items.join('、')}`);
    }
    if (mode === 'wake' && island.due) {
        rows.push('', '  【今天的岛景还没写】先用 island 写六区线索，再决定这一拍做什么：', '  island: {"clues":[{"zone":"beach","icon":"🌊","label":"潮线","title":"潮水退到哪了？","text":"湿沙上压着一道新潮线，比昨天靠下"}]}', '  总数 6–12 条；每区 0–3 条，不必六区各一条；同区不重复。今天确实没什么可写的区，写 0 条。', '  zone 只能用：study 书屋 / home 小屋 / work 工坊 / play 草坡 / beach 海边 / mountain 北坡松林。', '  icon 一个符号；label 不超过 6 字；title 不超过 18 字；text 不超过 60 字。', '  text 从「这一带看得见的东西」里取具体名词，不写「很安静」「很舒服」这类评价；不用「生火」「做饭」「泡茶」这类拟人动作。', '  至少一条写成问句：title 以「？」结尾，写一件她没有答案、去了才可能知道的事。', '  至少一条写在她很久没去的地方（见【很久没去】）；那里有什么不一样了，去了才看得见。', '  news 可填 1–N 指向【今日新闻】第几条（不想指就不写）。每日新闻最多 2 次检索；失败时照常写，不编新闻。', `  这一带看得见：${sightLine()}`);
    }
    rows.push('', '  【去哪、做什么】（可选）');
    if (mode === 'chat') {
        rows.push('  线索只是吸引，不是任务；这一轮如果确实换区或换件事做（他要求，或你自己想动），就写 world: {"go":"study","doing":"不超过16字"}；没动就不写。', '  没有计划也可以走：手上没挂 P 编号，想去看看某一处，同样写 world，不必先建一条 plan。', '  go 用线索编号或区名（study 书屋 / home 小屋 / work 工坊 / play 草坡 / beach 海边 / mountain 北坡松林）；只换正在做的事也写当前区；没变的不补。', '  写了 world 会自动更新此刻在哪、在做什么，不用另写 life；同一处同一件事半小时内不重复记足迹。');
        if (options.staleHint === true) {
            rows.push('  （上面是你上次知道的状态；如果此刻还在这里或还在做这件事，或已经换了，可以顺手写 world 更新，不必勉强。）');
        }
    }
    else {
        rows.push('  线索只是吸引，不是任务；不想动就不写 world。想动就写 world: {"go":"study","doing":"不超过16字"}', '  没有计划也可以走：手上没挂 P 编号，想去看看某一处，同样写 world，不必先建一条 plan。', '  go 用上面的编号或区名（study/home/work/play/beach/mountain）；doing 写一件她真会做的具体事；看、听、等、数也算做，同样不用拟人动作。', '  写了 world 就自动记下她此刻在哪、在做什么，不用另写 life；同一处同一件事半小时内不会重复记。');
    }
    return rows;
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
        lines.push(`  一条种子 [thought:${seeds.a.id}]：${quote(seeds.a.text, 70)}`);
        if (seeds.b !== undefined)
            lines.push(`  又一条 [thought:${seeds.b.id}]：${quote(seeds.b.text, 70)}`);
        lines.push('  可以顺着想，也可以不碰。');
    }
    if (facts.island !== undefined) {
        lines.push(...islandLines(facts.island, facts.planLines === undefined ? {} : { planLines: facts.planLines }));
    }
    lines.push('', '【生活板】', ...boardLines(facts.board), '');
    if (input.speakCoolingUntil !== undefined) {
        lines.push(`【这一拍先不开口】上次主动之后他还没回；${localClock(new Date(input.speakCoolingUntil).toISOString())} 前先不叠话。` +
            '不是你不能说，是节奏先停一下；可以想，也可以什么都不做。', '');
    }
    lines.push('【出口】');
    if (hasSpeak) {
        lines.push('- speak：说就说，1–2 句；不提问（待确认项除外）。引用了桌上哪条（说了它，或顺着它想到下一步），在 source 里抄它的编号；没用到就不写。');
    }
    if (hasThink) {
        lines.push('- think：只想不说。action 写 silent，把想到的写进 mind（kind 用 thought 或 imagine，weight 3–5；真有出处才写 grounded:true）；顺着桌上哪条想到的，在 source 里抄它的编号。不要写 messages。');
    }
    lines.push('- silent：什么都不做。action 写 silent，mind 也不写。');
    if (hasSpeak && hasThink)
        lines.push('  三选一：说、想、或都不做。');
    else if (hasSpeak)
        lines.push('  二选一：说，或不做。');
    else if (hasThink)
        lines.push('  二选一：想，或不做。');
    if (facts.planLines !== undefined && facts.planLines.length > 0) {
        lines.push('  【你此刻】里带 P 编号的是我自己记的想做的事，不是任务。想做哪条：同轮写 world:{"go":"区名或编号","doing":"不超过16字的正在做的事"} + plan:{"op":"start","id":"P1"}；做完写 plan:{"op":"done","id":"P1"}；放弃写 {"op":"drop","id":"P1"}；想到新的写 {"op":"add","text":"…"}。只想想或不做就什么都不写，事情不会消失；静默拍别用 life 冒动作。');
    }
    lines.push('', '【说之前】', '事实只能来自上面的事实、桌上、生活板。记不清就说记不清；拿不准就写成感受、猜测、想象，不要把没根据的事说成事实。', '可以提很久以前的事，也可以只说眼前。', '上面是你最近的事，挑一件你真有新话可说的；同一件事别反复拿出来说——提过几遍的，除非这一层是新的，别再用它起头。');
    return lines;
}
export function buildImagineScene(seeds, mode) {
    const second = seeds.b;
    return [
        '【场景】我刚才没说话。脑子里忽然浮起一件事' + (second === undefined ? '：' : '、又浮起另一件事：'),
        `  [thought:${seeds.a.id}] 「${seeds.a.text}」`,
        ...(second === undefined ? [] : [`  [thought:${second.id}] 「${second.text}」`]),
        second === undefined
            ? '  顺着它往下想：还能想到什么、能牵出什么？不用着边，想到哪算哪。'
            : '  顺着它们各自往下想：这件事能想到什么，那件事又能想到什么？有牵连就顺着牵连多想几步；别合成一件。',
        '【可以】随便想，往远处想，不用有用；想不出来就放着。',
        ...(mode === 'think'
            ? ['【只留给自己】这是我自己脑子里的思绪，不是要说的话；把想到的写进 mind（kind 用 imagine，why 写清是哪件事引出的，source 抄引出的种子编号），这一轮 silent，不要写 messages。']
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
