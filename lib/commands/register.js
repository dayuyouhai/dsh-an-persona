import { createPersonaCommand } from './persona.js';
export function registerPersonaCommand(ctx, deps) {
    const commands = ctx.get('commands');
    if (typeof commands?.register !== 'function') {
        const kind = typeof commands;
        const detail = kind === 'object' && commands !== null
            ? `register 不是函数（${typeof commands.register}）`
            : `ctx.get('commands') 返回 ${kind}`;
        deps.note(`commands:${kind}`);
        return { registered: false, name: 'persona', detail };
    }
    try {
        commands.register(createPersonaCommand(deps));
        return { registered: true, name: 'persona' };
    }
    catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        deps.note(`commands:${message}`);
        return { registered: false, name: 'persona', detail: `register 抛错：${message}` };
    }
}
