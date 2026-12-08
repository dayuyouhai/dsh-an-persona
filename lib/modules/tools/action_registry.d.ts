import type { SubpluginActionContext, SubpluginActionDef } from '../../core/subplugin.js';
import type { ActionRun } from '../../kernel/contracts/actions.js';
import type { DebugLog } from '../../memory/debug_log.js';
export interface ActionView {
    name: string;
    description: string;
    parameters?: Record<string, string>;
}
export interface ActionRegistry {
    register(def: SubpluginActionDef, owner: string): () => void;
    list(): ActionView[];
    run(name: string, args: Record<string, unknown>, context: SubpluginActionContext): Promise<ActionRun>;
    dropOwner(owner: string): void;
    dispose(): void;
}
export interface ActionRegistryOptions {
    debug?: DebugLog;
    enabled?: () => boolean;
}
export declare function createActionRegistry(options?: ActionRegistryOptions): ActionRegistry;
