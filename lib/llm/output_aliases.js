const ROOT_KEY_ALIASES = {
    为什么: 'why',
    思考: 'mind',
    可以说: 'speakable',
    动作: 'action',
    消息: 'messages',
    查询: 'query',
    范围: 'scope',
    条数: 'limit',
    顺序: 'order',
    调用: 'call',
    经历: 'experience',
};
const MIND_KEY_ALIASES = {
    类型: 'kind',
    内容: 'text',
    理由: 'why',
    权重: 'weight',
    依据: 'grounded',
    种子: 'seed',
};
const CALL_KEY_ALIASES = {
    名称: 'name',
    参数: 'args',
};
const ACTION_VALUES = {
    说: 'speak',
    说话: 'speak',
    开口: 'speak',
    沉默: 'silent',
    不说: 'silent',
    不开口: 'silent',
    查: 'lookup',
    查询: 'lookup',
    检索: 'lookup',
    调: 'call',
    调用: 'call',
};
const SPEAKABLE_VALUES = {
    是: 'yes',
    能: 'yes',
    可以: 'yes',
    需要桥: 'needs-bridge',
    要桥: 'needs-bridge',
    需要锚: 'needs-bridge',
    否: 'no',
    不: 'no',
    不能: 'no',
};
const MIND_KIND_VALUES = {
    思考: 'thought',
    线索: 'thread',
    立场: 'stance',
    想象: 'imagine',
};
function normalizeScalar(key, value, kind) {
    if (typeof value !== 'string')
        return value;
    const trimmed = value.trim();
    if (kind === 'root' && key === 'action' && ACTION_VALUES[trimmed] !== undefined)
        return ACTION_VALUES[trimmed];
    if (kind === 'root' && key === 'speakable' && SPEAKABLE_VALUES[trimmed] !== undefined)
        return SPEAKABLE_VALUES[trimmed];
    if (kind === 'mind' && key === 'kind' && MIND_KIND_VALUES[trimmed] !== undefined)
        return MIND_KIND_VALUES[trimmed];
    if (kind === 'mind' && key === 'grounded') {
        if (trimmed === '是' || trimmed === '真' || trimmed === '有')
            return true;
        if (trimmed === '否' || trimmed === '假' || trimmed === '无')
            return false;
    }
    return kind === 'root' && key === 'messages' ? [value] : value;
}
function childKind(key, kind) {
    if (kind !== 'root')
        return 'plain';
    if (key === 'mind')
        return 'mind';
    if (key === 'call')
        return 'call';
    return 'plain';
}
function normalizeValue(key, value, kind) {
    if (Array.isArray(value)) {
        return value.map((item) => (typeof item === 'string' ? item : normalizeValue(key, item, 'plain')));
    }
    if (value !== null && typeof value === 'object')
        return normalizeRecord(value, childKind(key, kind));
    return normalizeScalar(key, value, kind);
}
function aliasesFor(kind) {
    if (kind === 'root')
        return ROOT_KEY_ALIASES;
    if (kind === 'mind')
        return MIND_KEY_ALIASES;
    if (kind === 'call')
        return CALL_KEY_ALIASES;
    return {};
}
function normalizeRecord(input, kind) {
    const aliases = aliasesFor(kind);
    const direct = {};
    const aliased = [];
    for (const [key, value] of Object.entries(input)) {
        const canonical = aliases[key];
        if (canonical === undefined)
            direct[key] = normalizeValue(key, value, kind);
        else
            aliased.push([canonical, value]);
    }
    for (const [key, value] of aliased) {
        if (!(key in direct))
            direct[key] = normalizeValue(key, value, kind);
    }
    return direct;
}
export function normalizeOutputAliases(raw) {
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw))
        return raw;
    return normalizeRecord(raw, 'root');
}
