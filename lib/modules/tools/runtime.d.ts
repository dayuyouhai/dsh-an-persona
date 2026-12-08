import { type ActionRegistry, type ActionRegistryOptions } from './action_registry.js';
import { createGetStateTool, type GetStateDeps } from './state.js';
import type { PluginContext } from '../../core/types.js';
export interface ToolsModuleDeps extends ActionRegistryOptions {
}
export interface GetStateToolInput extends GetStateDeps {
    ctx: PluginContext;
}
export interface ToolsModule {
    actions: ActionRegistry;
    registerGetStateTool: (deps: GetStateToolInput) => ReturnType<typeof createGetStateTool>;
}
export declare function setupToolsModule(deps: ToolsModuleDeps): ToolsModule;
