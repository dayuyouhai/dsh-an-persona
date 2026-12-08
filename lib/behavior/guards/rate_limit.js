import { isAutonomousTrigger } from '../../core/mode.js';
import { pass, reject } from './base.js';
export const DEFAULT_RATE_LIMIT = {
    windowMs: 60_000,
    maxSpeaks: 3,
};
export function createRateLimitGuard(options = DEFAULT_RATE_LIMIT) {
    return {
        name: 'rate-limit',
        order: 20,
        check(action, ctx) {
            if (action.kind !== 'speak')
                return pass('rate-limit');
            if (!isAutonomousTrigger(ctx.trigger))
                return pass('rate-limit');
            const initiative = ctx.peripheral['initiative'];
            const factor = typeof initiative === 'number' ? 0.5 + initiative : 1;
            const limit = Math.max(1, Math.round(options.maxSpeaks * Math.min(1.5, Math.max(0.5, factor))));
            const cutoff = ctx.now - options.windowMs;
            const recent = ctx.recentSpeaks.filter((ts) => ts > cutoff);
            if (recent.length >= limit) {
                return reject('rate-limit', 'too-frequent', `窗口 ${Math.round(options.windowMs / 1000)}s 内已发言 ${recent.length} 次（上限 ${limit}）`);
            }
            return pass('rate-limit');
        },
    };
}
