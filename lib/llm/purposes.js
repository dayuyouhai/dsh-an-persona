export const INFER_PURPOSES = {
    chat: {
        id: 'chat', name: '对话', kind: 'reason', lane: 'foreground', model: 'chat',
        timeout: 'chat', known: true, now: true, guard: 'chat',
    },
    triage: {
        id: 'triage', name: '生活接管', kind: 'reason', lane: 'foreground', model: 'chat',
        timeout: 'chat', known: true, now: true, guard: 'chat',
    },
    consolidate: {
        id: 'consolidate', name: '记忆整理', kind: 'reason', lane: 'background', model: 'brain',
        timeout: 'brain', known: false, now: false, guard: 'fact_extract',
    },
    reconcile: {
        id: 'reconcile', name: '判断归并', kind: 'reason', lane: 'background', model: 'brain',
        timeout: 'quick', known: false, now: false, guard: 'fact_extract',
    },
    diary: {
        id: 'diary', name: '日记', kind: 'reason', lane: 'background', model: 'brain',
        timeout: 'brain', known: true, now: false, guard: 'chat',
    },
    day: {
        id: 'day', name: '日结', kind: 'reason', lane: 'background', model: 'brain',
        timeout: 'brain', known: true, now: false, guard: 'chat',
    },
    mind_evolve: {
        id: 'mind_evolve', name: '念头整理', kind: 'reason', lane: 'background', model: 'brain',
        timeout: 'brain', known: true, now: false, guard: 'chat',
    },
    learn: {
        id: 'learn', name: '学材料', kind: 'reason', lane: 'background', model: 'brain',
        timeout: 'brain', known: true, now: true, guard: 'chat',
    },
    learn_plan: {
        id: 'learn_plan', name: '自主选题', kind: 'reason', lane: 'background', model: 'brain',
        timeout: 'brain', known: true, now: true, guard: 'chat',
    },
    learn_pick: {
        id: 'learn_pick', name: '挑本地材料', kind: 'reason', lane: 'background', model: 'brain',
        timeout: 'quick', known: false, now: false, guard: 'chat',
    },
    tic: {
        id: 'tic', name: '学口头禅', kind: 'reason', lane: 'background', model: 'brain',
        timeout: 'brain', known: false, now: false, guard: 'chat',
    },
    upkeep: {
        id: 'upkeep', name: '人物卡保养', kind: 'reason', lane: 'background', model: 'brain',
        timeout: 'brain', known: false, now: false, guard: 'fact_extract',
    },
    search: {
        id: 'search', name: '联网检索', kind: 'transform', lane: 'background', model: 'search',
        timeout: 'quick', known: false, now: false, guard: 'chat',
        whyNone: '检索器只取材料、不产人格的话；人格会污染检索结果。',
    },
    caption: {
        id: 'caption', name: '识图', kind: 'transform', lane: 'background', model: 'vision',
        timeout: 'quick', known: false, now: false, guard: 'image_caption',
        whyNone: '识图只描述画面、供记忆使用；口吻会污染描述。',
    },
    repair: {
        id: 'repair', name: '输出修复', kind: 'transform', lane: 'foreground', model: 'chat',
        timeout: 'chat', known: false, now: false, guard: 'chat',
        whyNone: '把已经说出的话改写成契约 JSON，属于机械变换，不该重新带人格。',
    },
};
export function purposeOf(id) {
    return INFER_PURPOSES[id];
}
export const INFER_PURPOSE_IDS = [
    'chat', 'triage', 'consolidate', 'reconcile', 'diary', 'day', 'mind_evolve',
    'learn', 'learn_plan', 'learn_pick', 'tic', 'upkeep',
    'search', 'caption', 'repair',
];
