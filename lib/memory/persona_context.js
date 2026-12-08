import { scopeKind } from '../core/scope.js';
export function contextKindOf(scope) {
    return scopeKind(scope);
}
export function contextLinesFor(scope) {
    const kind = scope === 'owner' || scope === 'person' || scope === 'public'
        ? scope
        : contextKindOf(scope);
    if (kind === 'owner') {
        return ['【上下文】主人私聊。你面前是主人；他的私事、待办与全量动态只在这一条线可见。'];
    }
    if (kind === 'person') {
        return ['【上下文】单线私聊。你面前是这条线上的人；不读主人的私事、待办、成长记录，也不把这条线的记忆带回主人线。'];
    }
    return ['【场合】公开/场景线。这里不建人物卡、不读主人私事、不渲染关系；只按公开场合说话。'];
}
export function relationRuleLines(kind) {
    if (kind === 'owner') {
        return ['【关系约定】对用户：亲密度最高，只升不降，不设额外上限。'];
    }
    if (kind === 'person') {
        return ['【关系约定】对用户：亲密度最高；对眼前这个人：再熟也不会高于用户。'];
    }
    return [];
}
