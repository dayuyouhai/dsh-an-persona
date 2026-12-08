import type { SubpluginStateStore } from './memory/db/subplugin_state.js';
import type { ActionRegistry } from './modules/tools/action_registry.js';
import type { PluginContext } from './core/types.js';
import type { SettingsStore } from './core/settings.js';
import type { SubpluginChatApi } from './core/subplugin.js';
import type { AccountRegistry } from './core/subplugin.js';
import type { SubpluginsApi } from './ui/host/api_contract.js';
import type { DebugLog } from './memory/debug_log.js';
export declare function subpluginSpecifier(module: string, stamp?: string | number): string;
export interface SubpluginApiDeps {
    ctx: PluginContext;
    settings: SettingsStore;
    note: (message: string) => void;
    state: SubpluginStateStore;
    chat: SubpluginChatApi;
    actions: ActionRegistry;
    accounts: AccountRegistry;
    pluginsDir?: string;
    debug?: DebugLog;
}
export declare function createSubpluginsApi(deps: SubpluginApiDeps): SubpluginsApi;
