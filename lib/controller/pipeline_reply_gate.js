import { OWNER_SCOPE } from '../core/scope.js';
export function gateReply(args) {
    if (args.waking || args.trigger !== 'message')
        return undefined;
    const mood = args.deps.replyMood?.({ text: args.text, scope: args.deps.scope ?? OWNER_SCOPE, mentions: args.mentions });
    if (mood === undefined)
        return undefined;
    if (mood.reason !== 'mode-always')
        args.draft.reply = { action: mood.action, score: mood.score, reason: mood.reason };
    if (mood.action !== 'skip')
        return undefined;
    args.draft.action = { kind: 'silent' };
    const record = args.deps.objective.append({
        kind: 'message-observed',
        text: args.text,
        source: args.trigger,
        meta: { gating: args.gating.rule, reply: 'skip', reason: mood.reason },
    });
    return args.finish(args.draft, {
        passed: true,
        gatingRule: args.gating.rule,
        fsm: args.fsm,
        plan: { ...args.silentPlan, reason: 'mood-skip' },
        rejections: [],
        objectiveIds: record === undefined ? [] : [record.id],
        reply: mood,
    });
}
