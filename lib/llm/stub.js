import { isAutonomousRound } from './messages.js';
function respond(input) {
    const text = input.text.trim();
    const short = text.length > 40 ? `${text.slice(0, 40)}…` : text;
    if (text === '') {
        return { action: 'silent', messages: [] };
    }
    if (isAutonomousRound(input.trigger)) {
        return { action: 'silent', messages: [] };
    }
    if (/人格|你是谁|persona/i.test(text)) {
        return {
            action: 'speak',
            messages: ['我在。'],
            experience: { key: 'thought', value: `被问到自身定位：${short}`, confidence: 0.6 },
        };
    }
    if (/[?？]$/.test(text)) {
        const memoryHint = (input.lookupPack?.items.length ?? 0) > 0 ? '我记得之前提过相关的事。' : '';
        return {
            action: 'speak',
            messages: [`关于「${short}」，我倾向先确认背景再答。${memoryHint}`],
            experience: { key: 'mood', value: '被提问时的谨慎', confidence: 0.5 },
        };
    }
    if (input.state !== 'active') {
        return { action: 'silent', messages: [] };
    }
    return {
        action: 'speak',
        messages: [`听到了：${short}。`],
        experience: { key: 'relation', value: '对话继续中', confidence: 0.4 },
    };
}
export function createRuleReasoner() {
    return {
        implementation: 'rules/v1',
        async infer(input) {
            return respond(input);
        },
    };
}
