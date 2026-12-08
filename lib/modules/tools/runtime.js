import { createActionRegistry, } from './action_registry.js';
import { createGetStateTool, } from './state.js';
export function setupToolsModule(deps) {
    const actions = createActionRegistry(deps);
    return {
        actions,
        registerGetStateTool: (input) => {
            const tool = createGetStateTool(input);
            input.ctx.tools.register(tool);
            return tool;
        },
    };
}
