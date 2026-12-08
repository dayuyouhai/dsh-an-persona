import { elapsedPhrase } from '../core/time.js';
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
export function buildNormalScene(input) {
    const { thread, recall, lastScene, now } = input;
    const background = thread.background;
    const bgPhrase = background === undefined ? '' : elapsedPhrase(background.firstAt, now);
    const backgroundLine = background === undefined
        ? []
        : [
            `【背景】${background.hits !== undefined && background.hits > 1 ? `这件事我之前也想过 ${background.hits} 次` : '这件事我之前也想过'}${bgPhrase !== '' ? `，最早是${bgPhrase}` : ''}；不用现在想明白。`,
        ];
    const entryPhrase = elapsedPhrase(thread.firstAt, now);
    const entryLine = thread.kind !== 'thought' && thread.firstAt !== undefined && entryPhrase !== '' && now - Date.parse(thread.firstAt) >= 60 * 60_000
        ? [`【这件事】我想了 ${Math.max(1, thread.hits ?? 1)} 次，最早是${entryPhrase}。`]
        : [];
    const subject = thread.distraction === true
        ? '忽然冒出一个念头'
        : thread.kind === 'thought'
            ? '刚才冒出一句'
            : thread.kind === 'stance'
                ? '有个看法又浮出来'
                : '有件事还在转';
    const tail = thread.distraction === true
        ? '  跟刚才没关系。'
        : thread.kind === 'stance'
            ? '  这看法最近又冒出来了。'
            : '  先看看它，不用急着接。';
    const quote = (text) => {
        const flat = text.replace(/\s*\n\s*/g, ' ').trim();
        return `「${flat.length > 40 ? `${flat.slice(0, 40)}…` : flat}」`;
    };
    const stops = [];
    if (lastScene?.his !== undefined)
        stops.push(`他：${quote(lastScene.his)}`);
    if (lastScene?.mine !== undefined)
        stops.push(`我：${quote(lastScene.mine)}`);
    const sincePhrase = lastScene?.at === undefined ? '' : elapsedPhrase(lastScene.at, now);
    const opening = stops.length === 0
        ? '【场景】上一段话已经过去了。'
        : sincePhrase === ''
            ? `【场景】上一句说到：${stops.join('，')}。`
            : `【场景】上一句说到（${sincePhrase.trim()}）：${stops.join('，')}。`;
    return [
        opening,
        '  （上一段已经停下，这之间没有新的对话；那一段里的动作、位置和话题只属于那时候，不要替自己补一个正在进行的动作。）',
        `  先别急着找话，看我自己脑子里——${subject}：`,
        `  「${thread.text}」`,
        tail,
        ...backgroundLine,
        ...entryLine,
        ...(recall.length === 0 ? [] : ['【我想起】', ...recall.map((line) => `  ${line}`)]),
        ...(thread.residue === undefined
            ? []
            : [`【刚才还冒出一句】${thread.residue}（没头没尾，可以不管）`]),
        '【可以查】查记忆是我自己就能发起的，不必等谁开口；如果这半句里有一个事实不确定（「他上次是不是也这么说过」），先 lookup 再接着说；查不到就说记不清。',
        '【说还是写】这一轮先问一句：这句话是我自言自语，还是真要告诉他？',
        '自言自语、自己的动作/身体感觉、没想清的猜测，写进 mind，messages 留空。',
        '真要告诉他，先给 claim 分类：',
        '· fact：我查到了哪句原话/哪条记录，把原文片段写进 evidence；写不出原文就别说。',
        '· inference：我依据什么这么想，写进 basedOn，并用一句桥（「我刚刚想到…」）带出来，不能当成事实。',
        '· state：只说我自己的感觉/姿态/心情（「我有点担心」），别把它说成他的事。',
        '· speculation：猜测他的动机、设想没发生的事、天马行空，都不进 messages；留在 mind，或先 lookup 一次。',
        '查一次就够：只查那个会改变「说不说」的前提；查不到就记不清，不补设想。',
        '别把日记/念头原样搬进 messages：没头没尾的半句、只有我自己懂的指代，留在 mind；也别写「他还没喊我」「等他…」——那还是把我这一轮写成在等。',
        '【这是谁的时间】这一轮没有谁在等我回话。要说就是我自己想开口，不是接他上一句——他上一句已经过去了。',
        '可以出声，也可以只是自己想着；出声前先交代在说哪件事，出声时别问他、别等回应、别「你说呢」。不问候，不报时。',
    ];
}
