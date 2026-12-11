import { REPLY_DEFAULTS, resolveReplySettings } from '../../config/reply.js';
import { LEDGER_KEYS } from '../../memory/db/ledger.js';
function recordOf(input) {
    return typeof input === 'object' && input !== null && !Array.isArray(input)
        ? input
        : {};
}
export function createReplySettingsStore(options) {
    let current = resolveReplySettings(options.settings.read('reply') ?? options.fallback ?? REPLY_DEFAULTS);
    const stateKey = (scope) => `${LEDGER_KEYS.reply}:${scope}`;
    const state = (scope) => {
        const raw = options.ledger.read(stateKey(scope));
        const count = raw !== undefined && Number.isFinite(raw.consecutiveIgnores) ? raw.consecutiveIgnores : 0;
        return {
            consecutiveIgnores: Math.max(0, Math.round(count)),
            ...(typeof raw?.lastDecisionAt === 'string' ? { lastDecisionAt: raw.lastDecisionAt } : {}),
            ...(typeof raw?.lastReason === 'string' ? { lastReason: raw.lastReason } : {}),
        };
    };
    return {
        current: () => current,
        state,
        save(patch) {
            const next = resolveReplySettings({ ...current, ...recordOf(patch) });
            if (JSON.stringify(next) === JSON.stringify(current)) {
                return { ok: false, error: 'no-valid-field' };
            }
            const written = options.settings.save('reply', next);
            if (written.ok)
                current = next;
            return written.ok ? { ok: true, settings: next } : { ok: false, error: written.error };
        },
        noteDecision(scope, decision) {
            const prev = state(scope);
            if (decision.action !== 'skip' && prev.consecutiveIgnores === 0)
                return;
            const next = {
                consecutiveIgnores: decision.action === 'skip' ? prev.consecutiveIgnores + 1 : 0,
                lastDecisionAt: new Date().toISOString(),
                lastReason: decision.reason,
            };
            options.ledger.update(stateKey(scope), () => next);
        },
    };
}
