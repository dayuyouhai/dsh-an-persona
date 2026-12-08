import { assemble, phaseOf, specOf, allows } from './prompt_blocks.js';
function wireText(messages) {
    return messages
        .map((message) => message.content.map((part) => (part.type === 'text' ? part.text : '[图片]')).join(''))
        .join('\n\n');
}
function assertPhase(blocks, phase, where) {
    for (const item of blocks) {
        const spec = specOf(item.id);
        if (phaseOf(spec) !== phase) {
            throw new Error(`prompt 段 ${item.id} 是 ${phaseOf(spec)}，不能放进 ${where}`);
        }
    }
}
function assertTrace(trace) {
    for (const item of trace ?? [])
        specOf(item.id);
}
export function compilePrompt(input) {
    if (input.userBlocks !== undefined && input.wire !== undefined) {
        throw new Error('userBlocks 与 wire 只能二选一');
    }
    assertPhase(input.systemBlocks, 'system', 'systemBlocks');
    const system = assemble(input.systemBlocks, {
        purpose: input.purpose,
        audience: input.audience,
        sep: '\n',
    });
    let messages;
    let user;
    let userTrace;
    if (input.wire !== undefined) {
        const spec = specOf(input.wire.id);
        if (phaseOf(spec) !== 'user')
            throw new Error(`wire 段 ${input.wire.id} 不是 user 段`);
        if (!allows(input.wire.id, input.purpose, input.audience)) {
            throw new Error(`wire 段 ${input.wire.id} 在当前用途/关系线下没有资格`);
        }
        assertTrace(input.wire.trace);
        messages = input.wire.messages;
        user = wireText(messages);
        userTrace = [
            { id: spec.id, name: spec.name, slot: spec.slot, chars: user.length },
            ...(input.wire.trace ?? []),
        ];
    }
    else {
        assertPhase(input.userBlocks ?? [], 'user', 'userBlocks');
        const body = assemble(input.userBlocks ?? [], {
            purpose: input.purpose,
            audience: input.audience,
        });
        messages = [{ role: 'user', content: [{ type: 'text', text: body.text }] }];
        user = body.text;
        userTrace = body.trace;
    }
    const trace = [...system.trace, ...userTrace];
    const textById = new Map([...input.systemBlocks, ...(input.userBlocks ?? [])].map((item) => [item.id, item.text]));
    return {
        system: system.text,
        messages,
        user,
        trace,
        rendered: trace.map((item) => ({
            ...item,
            text: item.id === input.wire?.id ? user : (textById.get(item.id) ?? ''),
        })),
    };
}
