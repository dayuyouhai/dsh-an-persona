const ALL = ['owner', 'guest', 'public'];
const OWNER = ['owner'];
const OWNER_GUEST = ['owner', 'guest'];
const CHAT = ['chat', 'triage'];
export const PROMPT_BLOCKS = [
    { id: 'persona.self', name: '人格·固定', slot: 'system', purposes: '*', audience: ALL, order: 0 },
    { id: 'person.known', name: '人物卡·固定', slot: 'system', purposes: ['chat', 'triage', 'diary', 'day', 'mind_evolve', 'learn', 'learn_plan'], audience: ALL, order: 5 },
    { id: 'self.now', name: '此刻', slot: 'userHead', purposes: ['learn', 'learn_plan'], audience: ALL, order: 6 },
    { id: 'consolidate.system', name: '整理·契约', slot: 'system', purposes: ['consolidate'], audience: OWNER_GUEST, order: 100, editable: true },
    { id: 'reconcile.system', name: '归并·契约', slot: 'system', purposes: ['reconcile'], audience: OWNER, order: 100, editable: true },
    { id: 'diary.system', name: '日记·契约', slot: 'system', purposes: ['diary'], audience: OWNER, order: 100, editable: true },
    { id: 'day.system', name: '日结·契约', slot: 'system', purposes: ['day'], audience: OWNER, order: 100, editable: true },
    { id: 'day.cues.system', name: '日段检索词·契约', slot: 'system', purposes: ['day'], audience: OWNER, order: 101, editable: true },
    { id: 'day.cues.rewrite.system', name: '日段检索词重写·契约', slot: 'system', purposes: ['day'], audience: OWNER, order: 102, editable: true },
    { id: 'day.fact_labels.system', name: '事实标签学习·契约', slot: 'system', purposes: ['day'], audience: OWNER, order: 103, editable: true },
    { id: 'learn.system', name: '学材料·契约', slot: 'system', purposes: ['learn'], audience: OWNER, order: 100, editable: true },
    { id: 'learn_digest.system', name: '主题整理·契约', slot: 'system', purposes: ['learn'], audience: OWNER, order: 100, editable: true },
    { id: 'learn_plan.system', name: '自主选题·契约', slot: 'system', purposes: ['learn_plan'], audience: OWNER, order: 100, editable: true },
    { id: 'learn_pick.system', name: '挑材料·契约', slot: 'system', purposes: ['learn_pick'], audience: OWNER, order: 100, editable: true },
    { id: 'search.system', name: '检索·契约', slot: 'system', purposes: ['search'], audience: ALL, order: 100, editable: true },
    { id: 'caption.system', name: '识图·契约', slot: 'system', purposes: ['caption'], audience: ALL, order: 100, editable: true },
    { id: 'upkeep.system', name: '保养·契约', slot: 'system', purposes: ['upkeep'], audience: OWNER, order: 100, editable: true },
    { id: 'tic.system', name: '口头禅·契约', slot: 'system', purposes: ['tic'], audience: OWNER, order: 100, editable: true },
    { id: 'repair.system', name: '修复·契约', slot: 'system', purposes: ['repair'], audience: ALL, order: 100, editable: true },
    { id: 'mind.evolve.system', name: '念头整理·契约', slot: 'system', purposes: ['mind_evolve'], audience: OWNER, order: 100, editable: true },
    { id: 'kernel.output.rule', name: '输出·总则', slot: 'system', purposes: ['chat'], audience: ALL, order: 1000 },
    { id: 'kernel.say.send', name: '说话·分段', slot: 'system', purposes: ['chat'], audience: ALL, order: 1010 },
    { id: 'kernel.say.emoji', name: '说话·表情', slot: 'system', purposes: ['chat'], audience: ALL, order: 1020 },
    { id: 'kernel.say.lexicon', name: '表情·词表', slot: 'system', purposes: ['chat'], audience: ALL, order: 1030 },
    { id: 'kernel.mind.diary', name: '念头·记法', slot: 'system', purposes: ['chat'], audience: ALL, order: 1040 },
    { id: 'kernel.flow.order', name: '说话·先后', slot: 'system', purposes: ['chat'], audience: ALL, order: 1050 },
    { id: 'kernel.messages.notdiary', name: '说话·别搬念头', slot: 'system', purposes: ['chat'], audience: ALL, order: 1055 },
    { id: 'kernel.platform.identity', name: '平台·身份核验', slot: 'system', purposes: ['chat'], audience: ALL, order: 1070 },
    { id: 'kernel.lookup.catalog', name: '能查的记录', slot: 'system', purposes: ['chat'], audience: ALL, order: 1080 },
    { id: 'kernel.lookup.capability', name: '查·能力', slot: 'system', purposes: ['chat'], audience: ALL, order: 1090 },
    { id: 'kernel.lookup.how', name: '查·怎么查', slot: 'system', purposes: ['chat'], audience: ALL, order: 1100 },
    { id: 'kernel.lookup.reply', name: '查·怎么答', slot: 'system', purposes: ['chat'], audience: ALL, order: 1110 },
    { id: 'kernel.lookup.shape', name: '查·写法', slot: 'system', purposes: ['chat'], audience: ALL, order: 1120 },
    { id: 'kernel.search.shape', name: '搜外面·写法', slot: 'system', purposes: ['chat'], audience: ALL, order: 1125 },
    { id: 'kernel.hands', name: '动作·手与写法', slot: 'system', purposes: ['chat'], audience: ALL, order: 1130 },
    { id: 'kernel.recall.float', name: '回忆·浮上来', slot: 'system', purposes: ['chat'], audience: ALL, order: 1140 },
    { id: 'kernel.recall.already', name: '回忆·已说过', slot: 'system', purposes: ['chat'], audience: ALL, order: 1150 },
    { id: 'kernel.recall.link', name: '回忆·关联', slot: 'system', purposes: ['chat'], audience: ALL, order: 1160 },
    { id: 'kernel.recall.word', name: '回忆·旧词', slot: 'system', purposes: ['chat'], audience: ALL, order: 1170 },
    { id: 'kernel.lookup.think', name: '查·想法', slot: 'system', purposes: ['chat'], audience: ALL, order: 1180 },
    { id: 'kernel.learn.material', name: '学问·材料', slot: 'system', purposes: ['chat'], audience: ALL, order: 1190 },
    { id: 'kernel.todo', name: '待办·入口与出口', slot: 'system', purposes: ['chat'], audience: ALL, order: 1200 },
    { id: 'kernel.life.state', name: '生活·此刻', slot: 'system', purposes: ['chat'], audience: ALL, order: 1205 },
    { id: 'kernel.output.shape', name: '输出·形状', slot: 'system', purposes: ['chat'], audience: ALL, order: 1210 },
    { id: 'kernel.output.example', name: '输出·例子', slot: 'system', purposes: ['chat'], audience: ALL, order: 1220 },
    { id: 'kernel.experience.note', name: '经验·记法', slot: 'system', purposes: ['chat'], audience: ALL, order: 1230 },
    { id: 'kernel.why.rule', name: '输出·why', slot: 'system', purposes: ['chat'], audience: ALL, order: 1240 },
    { id: 'kernel.output.no-tool', name: '输出·无动作', slot: 'system', purposes: ['chat'], audience: ALL, order: 1250 },
    { id: 'kernel.output.json', name: '输出·只回 JSON', slot: 'system', purposes: ['chat'], audience: ALL, order: 1260 },
    { id: 'kernel.triage.capability', name: '接管·能力', slot: 'system', purposes: ['triage'], audience: ALL, order: 2000 },
    { id: 'kernel.triage.action', name: '接管·只处置', slot: 'system', purposes: ['triage'], audience: ALL, order: 2010 },
    { id: 'kernel.triage.forbid', name: '接管·禁止字段', slot: 'system', purposes: ['triage'], audience: ALL, order: 2020 },
    { id: 'kernel.triage.state', name: '接管·必须推进', slot: 'system', purposes: ['triage'], audience: ALL, order: 2030 },
    { id: 'kernel.triage.mind', name: '接管·不冒充', slot: 'system', purposes: ['triage'], audience: ALL, order: 2040 },
    { id: 'kernel.triage.shape', name: '接管·写法', slot: 'system', purposes: ['triage'], audience: ALL, order: 2050 },
    { id: 'kernel.triage.json', name: '接管·只回 JSON', slot: 'system', purposes: ['triage'], audience: ALL, order: 2060 },
    { id: 'chat.personNow', name: '他·此刻', slot: 'state', field: 'personNote', purposes: CHAT, audience: OWNER_GUEST, order: 10 },
    { id: 'chat.todo', name: '带编号的待办', slot: 'state', field: 'todoBlock', purposes: CHAT, audience: OWNER, order: 20, limit: { chars: 2400 } },
    { id: 'chat.lifeToday', name: '今天的处置', slot: 'state', field: 'lifeToday', purposes: CHAT, audience: OWNER, order: 25, limit: { chars: 2000 } },
    { id: 'chat.stats', name: '我攒下的', slot: 'state', field: 'stats', purposes: CHAT, audience: OWNER, order: 30 },
    { id: 'chat.sessionLearn', name: '这一会话用得上', slot: 'state', field: 'sessionLearn', purposes: CHAT, audience: OWNER, order: 40, limit: { chars: 2400 } },
    { id: 'chat.capabilities', name: '这轮能做的', slot: 'state', field: 'capabilities', purposes: CHAT, audience: ALL, order: 50 },
    { id: 'chat.receipt', name: '上一轮代码记的', slot: 'state', field: 'receipt', purposes: CHAT, audience: ALL, order: 60 },
    { id: 'chat.lifeState', name: '人格·此刻', slot: 'state', field: 'lifeState', purposes: CHAT, audience: OWNER, order: 65 },
    { id: 'chat.now', name: '此刻', slot: 'state', field: 'brief', purposes: CHAT, audience: ALL, order: 70 },
    { id: 'chat.carried', name: '前面聊过的', slot: 'state', field: 'carried', purposes: CHAT, audience: OWNER, order: 81, limit: { chars: 3000 } },
    { id: 'chat.todayTimeline', name: '今天早些时候', slot: 'state', field: 'todayTimeline', purposes: CHAT, audience: OWNER, order: 90, limit: { chars: 3000 } },
    { id: 'chat.dayDigest', name: '最近几天', slot: 'state', field: 'dayDigest', purposes: CHAT, audience: OWNER, order: 100, limit: { chars: 3000 } },
    { id: 'chat.lookupPack', name: '我查到的', slot: 'state', field: 'lookupPack', purposes: CHAT, audience: ALL, order: 110, limit: { chars: 12000 } },
    { id: 'chat.webPack', name: '我搜到的网页', slot: 'state', field: 'webPack', purposes: CHAT, audience: ALL, order: 115, limit: { chars: 6000 } },
    { id: 'chat.turnNotes', name: '这一轮刚做的', slot: 'state', field: 'turnNotes', purposes: CHAT, audience: ALL, order: 120 },
    { id: 'chat.scene', name: '此刻场景', slot: 'state', field: 'scene', purposes: CHAT, audience: ALL, order: 130 },
    { id: 'chat.opening', name: '起头句', slot: 'tail', purposes: CHAT, audience: ALL, order: 200 },
    { id: 'chat.situation', name: '此刻的状态头', slot: 'tail', purposes: CHAT, audience: ALL, order: 210 },
    { id: 'chat.evidence', name: '预取证据', slot: 'tail', field: 'evidence', purposes: CHAT, audience: OWNER, order: 240, limit: { chars: 6000 } },
    { id: 'chat.history', name: '上文', slot: 'tail', field: 'history', purposes: CHAT, audience: ALL, order: 245, limit: { chars: 8000 } },
    { id: 'chat.gap', name: '时间缺口', slot: 'tail', purposes: CHAT, audience: ALL, order: 246 },
    { id: 'chat.ownWords', name: '他这句里的旧词', slot: 'tail', field: 'ownWords', purposes: CHAT, audience: OWNER, order: 250 },
    { id: 'chat.from', name: '这一句从哪来', slot: 'tail', field: 'from', purposes: CHAT, audience: ALL, order: 255 },
    { id: 'chat.current', name: '他这一句', slot: 'tail', field: 'text', purposes: CHAT, audience: ALL, order: 260 },
    { id: 'chat.files', name: '附件·文本', slot: 'tail', field: 'attachments', purposes: CHAT, audience: ALL, order: 270, limit: { chars: 12000 } },
    { id: 'chat.images', name: '附件·图片', slot: 'parts', field: 'attachments', purposes: CHAT, audience: ALL, order: 280 },
    { id: 'chat.wire', name: '对话正文', slot: 'parts', purposes: CHAT, audience: ALL, order: 2000 },
    { id: 'consolidate.dialogue', name: '这一段对话', slot: 'body', purposes: ['consolidate'], audience: OWNER_GUEST, order: 10, limit: { chars: 20000 } },
    { id: 'consolidate.observations', name: '还没定的侧面', slot: 'body', purposes: ['consolidate'], audience: OWNER, order: 20 },
    { id: 'consolidate.known', name: '记过的场合', slot: 'body', purposes: ['consolidate'], audience: OWNER, order: 30, limit: { chars: 6000 } },
    { id: 'consolidate.pending', name: '关于他的旧事', slot: 'body', purposes: ['consolidate'], audience: OWNER, order: 40, limit: { chars: 6000 } },
    { id: 'consolidate.judgments', name: '以前的判断', slot: 'body', purposes: ['consolidate'], audience: OWNER, order: 50, limit: { chars: 6000 } },
    { id: 'consolidate.facts', name: '记下的事实', slot: 'body', purposes: ['consolidate'], audience: OWNER, order: 60, limit: { chars: 6000 } },
    { id: 'consolidate.growth', name: '长出来的性格', slot: 'body', purposes: ['consolidate'], audience: OWNER, order: 70 },
    { id: 'consolidate.terms', name: '称呼', slot: 'body', purposes: ['consolidate'], audience: OWNER, order: 80 },
    { id: 'consolidate.selfTerms', name: '人格的叫法', slot: 'body', purposes: ['consolidate'], audience: OWNER, order: 90 },
    { id: 'consolidate.selfRefs', name: '人格的自称', slot: 'body', purposes: ['consolidate'], audience: OWNER, order: 95 },
    { id: 'consolidate.footer', name: '整理要求', slot: 'body', purposes: ['consolidate'], audience: OWNER_GUEST, order: 100, editable: true },
    { id: 'reconcile.items', name: '我现在的判断', slot: 'body', purposes: ['reconcile'], audience: OWNER, order: 10 },
    { id: 'diary.material', name: '这一天的材料', slot: 'body', purposes: ['diary'], audience: OWNER, order: 10, limit: { chars: 16000 } },
    { id: 'mind.evolve.material', name: '念头整理·这一簇', slot: 'body', purposes: ['mind_evolve'], audience: OWNER, order: 10, limit: { chars: 6000 } },
    { id: 'mind.evolve.prompt', name: '念头整理要求', slot: 'body', purposes: ['mind_evolve'], audience: OWNER, order: 20, editable: true },
    { id: 'diary.prompt', name: '日记要求', slot: 'body', purposes: ['diary'], audience: OWNER, order: 20, editable: true },
    { id: 'day.material', name: '这一天的材料', slot: 'body', purposes: ['day'], audience: OWNER, order: 10, limit: { chars: 16000 } },
    { id: 'day.cues.material', name: '日段检索词·材料', slot: 'body', purposes: ['day'], audience: OWNER, order: 12, limit: { chars: 16000 } },
    { id: 'day.cues.rewrite.material', name: '日段检索词重写·材料', slot: 'body', purposes: ['day'], audience: OWNER, order: 13, limit: { chars: 12000 } },
    { id: 'day.prompt', name: '日结要求', slot: 'body', purposes: ['day'], audience: OWNER, order: 20, editable: true },
    { id: 'day.cues.prompt', name: '日段检索词要求', slot: 'body', purposes: ['day'], audience: OWNER, order: 22, editable: true },
    { id: 'day.cues.rewrite.prompt', name: '日段检索词重写要求', slot: 'body', purposes: ['day'], audience: OWNER, order: 23, editable: true },
    { id: 'day.fact_labels.prompt', name: '事实标签学习', slot: 'body', purposes: ['day'], audience: OWNER, order: 24, limit: { chars: 8000 } },
    { id: 'learn.now', name: '状态机·此刻', slot: 'body', purposes: ['learn'], audience: OWNER, order: 8, limit: { chars: 1200 } },
    { id: 'learn.context', name: '最近摘要与旧事', slot: 'body', purposes: ['learn'], audience: OWNER, order: 10, limit: { chars: 6000 } },
    { id: 'learn.source', name: '材料', slot: 'body', purposes: ['learn'], audience: ALL, order: 20, limit: { chars: 24000 } },
    { id: 'learn.focus', name: '为什么学', slot: 'body', purposes: ['learn'], audience: ALL, order: 30 },
    { id: 'learn.prompt', name: '蒸馏要求', slot: 'body', purposes: ['learn'], audience: ALL, order: 40, editable: true },
    { id: 'learn.claims', name: '搜索材料·来源约束', slot: 'body', purposes: ['learn'], audience: ALL, order: 35, editable: true },
    { id: 'learn.questions', name: '主题开放问题', slot: 'body', purposes: ['learn'], audience: OWNER, order: 36, limit: { chars: 1200 } },
    { id: 'learn_digest.context', name: '主题整理·材料', slot: 'body', purposes: ['learn'], audience: OWNER, order: 50, limit: { chars: 20000 } },
    { id: 'learn_digest.prompt', name: '主题整理·要求', slot: 'body', purposes: ['learn'], audience: OWNER, order: 60, editable: true },
    { id: 'learn_plan.context', name: '动机上下文', slot: 'body', purposes: ['learn_plan'], audience: OWNER, order: 10, limit: { chars: 6000 } },
    { id: 'learn_plan.prompt', name: '选题要求', slot: 'body', purposes: ['learn_plan'], audience: OWNER, order: 20, editable: true },
    { id: 'learn_pick.list', name: '可选材料', slot: 'body', purposes: ['learn_pick'], audience: OWNER, order: 10, limit: { chars: 6000 } },
    { id: 'learn_pick.prompt', name: '挑选要求', slot: 'body', purposes: ['learn_pick'], audience: OWNER, order: 20, editable: true },
    { id: 'tic.material', name: '对话材料', slot: 'body', purposes: ['tic'], audience: OWNER, order: 10, limit: { chars: 6000 } },
    { id: 'tic.existing', name: '已有的口头禅', slot: 'body', purposes: ['tic'], audience: OWNER, order: 20 },
    { id: 'tic.prompt', name: '蒸馏要求', slot: 'body', purposes: ['tic'], audience: OWNER, order: 30, editable: true },
    { id: 'upkeep.people', name: '他这张卡', slot: 'body', purposes: ['upkeep'], audience: OWNER, order: 10 },
    { id: 'upkeep.items', name: '判断池', slot: 'body', purposes: ['upkeep'], audience: OWNER, order: 20, limit: { chars: 6000 } },
    { id: 'upkeep.prompt', name: '保养要求', slot: 'body', purposes: ['upkeep'], audience: OWNER, order: 30, editable: true },
    { id: 'search.query', name: '检索词', slot: 'body', purposes: ['search'], audience: ALL, order: 10 },
    { id: 'caption.image', name: '图片', slot: 'parts', purposes: ['caption'], audience: ALL, order: 10 },
    { id: 'repair.raw', name: '原话', slot: 'body', purposes: ['repair'], audience: ALL, order: 10, limit: { chars: 6000 } },
];
const BY_ID = new Map(PROMPT_BLOCKS.map((spec) => [spec.id, spec]));
const DEFAULT_CONTROL = { enabled: () => true };
let promptControl = DEFAULT_CONTROL;
export function setPromptControl(control) {
    promptControl = control;
}
export function setPromptModuleGate(enabled) {
    promptControl = { ...promptControl, enabled };
}
export function phaseOf(spec) {
    return spec.slot === 'system' ? 'system' : 'user';
}
function effectiveOrder(spec) {
    const override = promptControl.order?.(spec.id, phaseOf(spec));
    return typeof override === 'number' && Number.isFinite(override) ? override : spec.order;
}
export function promptOrder(id, phase) {
    return effectiveOrder(specOf(id));
}
export function specOf(id) {
    const spec = BY_ID.get(id);
    if (spec === undefined)
        throw new Error(`prompt block 未注册：${id}`);
    return spec;
}
export function block(id, text) {
    const spec = specOf(id);
    const override = spec.editable === true ? promptControl.text?.(id) : undefined;
    const resolved = override === undefined ? text : override;
    return { id, name: spec.name, slot: spec.slot, text: resolved, chars: resolved.length };
}
function eligible(spec, purpose, audience) {
    if (!spec.id.startsWith('kernel.') && !promptControl.enabled(spec.id))
        return false;
    if (spec.purposes !== '*' && !spec.purposes.includes(purpose))
        return false;
    return spec.audience.includes(audience);
}
export function assemble(blocks, where) {
    const parts = [];
    const trace = [];
    const allowed = [];
    for (const item of blocks) {
        if (item.text.trim() === '')
            continue;
        const spec = specOf(item.id);
        if (!eligible(spec, where.purpose, where.audience)) {
            trace.push({ id: item.id, name: item.name, slot: item.slot, chars: item.chars, denied: true });
            continue;
        }
        allowed.push({ item, spec });
    }
    allowed.sort((left, right) => effectiveOrder(left.spec) - effectiveOrder(right.spec));
    for (const { item, spec } of allowed) {
        parts.push(item.text);
        trace.push({
            id: item.id,
            name: item.name,
            slot: item.slot,
            chars: item.chars,
            ...(spec.limit?.chars !== undefined && item.chars > spec.limit.chars ? { over: true } : {}),
        });
    }
    return { text: parts.join(where.sep ?? '\n\n'), trace };
}
export function allows(id, purpose, audience) {
    return eligible(specOf(id), purpose, audience);
}
export const PROMPT_FIELDS = [
    ...new Set(PROMPT_BLOCKS.flatMap((spec) => (spec.field === undefined ? [] : [spec.field]))),
];
export function fieldsForbidden(audience) {
    const allowed = new Set();
    for (const spec of PROMPT_BLOCKS) {
        if (spec.field !== undefined && spec.audience.includes(audience))
            allowed.add(spec.field);
    }
    return PROMPT_FIELDS.filter((field) => !allowed.has(field));
}
