import { createMomentFactGate } from '../controller/fact_gate.js';
export function createWakeWiring(input) {
    return {
        ...(input.factGuard === undefined
            ? {}
            : {
                factGate: createMomentFactGate({
                    ready: () => input.factGuard.ready(),
                    check: (rows) => input.factGuard.checkText(rows),
                }),
            }),
        momentFacts: () => {
            const recent = input.chat.recent(6);
            const lastEntry = recent[recent.length - 1];
            const lastUser = [...recent].reverse().find((entry) => entry.role === 'user');
            return {
                ...(lastEntry === undefined
                    ? {}
                    : { lastEntry: { role: lastEntry.role, text: lastEntry.text, at: lastEntry.at } }),
                ...(lastUser === undefined
                    ? {}
                    : { lastUser: { text: lastUser.text, at: lastUser.at } }),
                repliedSinceLastSpoke: (at) => input.chat.hasUserAfter(at),
            };
        },
        mood: () => {
            const dynamics = input.persona.disposition();
            const traits = input.persona.profile().selections.traits;
            const words = [
                dynamics.initiative >= 0.5 ? '想开口' : '没什么劲',
                dynamics.curiosity >= 0.5 ? '好奇' : '不好奇',
                dynamics.warmth >= 0.5 ? '暖' : '冷一点',
            ];
            if (traits.includes('quiet'))
                words.push('偏静');
            if (traits.includes('cold'))
                words.push('有点冷');
            if (traits.includes('passive'))
                words.push('被动');
            return words;
        },
        board: input.board,
    };
}
