import { canSpeak } from '../fsm.js';
import { pass, reject } from './base.js';
export function createPermissionGuard() {
    return {
        name: 'permission',
        order: 10,
        check(action, ctx) {
            if (!ctx.active)
                return reject('permission', 'persona-inactive', '人格处于停用状态');
            if (action.kind === 'silent')
                return pass('permission');
            if (action.segments.length === 0)
                return reject('permission', 'empty-action', '动作为空');
            if (!canSpeak(ctx.state)) {
                return reject('permission', `state-${ctx.state}`, `FSM 处于 ${ctx.state}，不允许发言`);
            }
            return pass('permission');
        },
    };
}
