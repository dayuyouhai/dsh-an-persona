const HELP = [
    '用法：',
    '  /persona state            当前人格与运行状态',
    '  /persona rollback [版本]  列出或回滚人格状态版本',
    '  /persona evolve           已停用：倾向改由交流自评，接成固定答复',
    '  /persona drift            立刻跑一次整理，看有没有新的观察态（不会自动长期化）',
    '  /persona merge            立刻把记重了的判断并成一条（同义不同说法）',
    '  /persona feed <文本>      把一句话喂进管线（@ 前缀视为被点名）',
    '  /persona recall <关键词>  检索客观记忆',
    '  /persona profile          当前人格档案（名字 + 选中的几样）',
    '  /persona set <字段> <值>   设置 name|gender|age|must|forbid',
].join('\n');
export function createPersonaCommand(deps) {
    return {
        name: 'persona',
        description: '人格插件：查看状态、喂入一句话、检索记忆',
        input: { hint: 'state | profile | set <字段> <值> | feed <文本>' },
        async handler(invocation) {
            const raw = invocation.rawInput.trim();
            if (raw === '')
                return { kind: 'success', text: HELP };
            const [head, ...rest] = raw.split(/\s+/u);
            const tail = rest.join(' ').trim();
            try {
                if (head === 'state')
                    return { kind: 'success', text: deps.state() };
                if (head === 'profile')
                    return { kind: 'success', text: deps.profile() };
                if (head === 'set') {
                    const [field, ...value] = tail.split(/\s+/u);
                    if (field === undefined || value.length === 0) {
                        return { kind: 'error', text: '用法：/persona set <字段> <值>（字段：name|gender|age|must|forbid）' };
                    }
                    return { kind: 'success', text: deps.set(field, value.join(' ').trim()) };
                }
                if (head === 'rollback') {
                    if (tail === '')
                        return { kind: 'success', text: deps.rollback(undefined) };
                    const version = Number.parseInt(tail, 10);
                    if (!Number.isFinite(version))
                        return { kind: 'error', text: 'rollback 需要一个数字版本号' };
                    return { kind: 'success', text: deps.rollback(version) };
                }
                if (head === 'evolve') {
                    return { kind: 'success', text: await deps.evolve(invocation.agent) };
                }
                if (head === 'drift') {
                    return { kind: 'success', text: await deps.drift() };
                }
                if (head === 'merge') {
                    return { kind: 'success', text: await deps.merge() };
                }
                if (head === 'recall') {
                    if (tail === '')
                        return { kind: 'error', text: 'recall 需要一个关键词' };
                    return { kind: 'success', text: deps.recall(tail) };
                }
                if (head === 'feed') {
                    if (tail === '')
                        return { kind: 'error', text: 'feed 需要一段文本' };
                    const mentions = tail.startsWith('@');
                    return { kind: 'success', text: await deps.feed(mentions ? tail.slice(1).trim() : tail, mentions) };
                }
                const mentions = raw.startsWith('@');
                return { kind: 'success', text: await deps.feed(mentions ? raw.slice(1).trim() : raw, mentions) };
            }
            catch (error) {
                return { kind: 'error', text: `命令执行失败：${error instanceof Error ? error.message : String(error)}` };
            }
        },
    };
}
export const EVOLVE_NOTICE = '倾向由交流自评（每次整理产出时打分，不再手动触发）；看当前值用 /persona state';
export function personaStateText(input) {
    const grown = [...input.growth].sort((left, right) => right.appliedAt.localeCompare(left.appliedAt));
    const latest = grown[0];
    return [
        `人格 v${input.version ?? '—'} · ${input.active ? '激活' : '停用'}`,
        `档案：${input.identity} · ${input.composition}`,
        `记忆：客观 ${input.objective} 条 / 主观 ${input.subjectiveKeys} 键`,
        `FSM ${input.fsm} · 近窗发言 ${input.recentSpeaks} 次`,
        `trace 环 ${input.trace.size}/${input.trace.capacity}（丢弃 ${input.trace.dropped}）`,
        latest === undefined
            ? '长出来的性格：还没有（聊够一段，整理时会自己认一句）'
            : `长出来的性格：${grown.length} 条（最新：${latest.text}）`,
    ].join('\n');
}
export function formatRecall(hits) {
    return hits
        .map((hit, index) => `${index + 1}. ${hit.text.slice(0, 160)}`)
        .join('\n');
}
