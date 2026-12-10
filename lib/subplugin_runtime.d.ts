import type { ActionRegistry } from './modules/tools/action_registry.js';
import type { LastChannel } from './controller/last_channel.js';
import type { OutboundChannel } from './controller/outbound_channel.js';
import type { ChatHub } from './core/chat_hub.js';
import type { PluginContext } from './core/types.js';
import type { SettingsStore } from './core/settings.js';
import type { SubpluginChatApi } from './core/subplugin.js';
import type { AccountRegistry } from './core/subplugin.js';
import type { ChatLog } from './ui/host/chat_log.js';
import type { SubpluginsApi } from './ui/host/api_contract.js';
import type { DebugLog } from './memory/debug_log.js';
import type { SubpluginStateStore } from './memory/db/subplugin_state.js';
import type { Ledger } from './memory/db/ledger.js';
import type { DbHandle } from './memory/db/connect.js';
export interface SubpluginRuntimeDeps {
    ctx: PluginContext;
    settings: SettingsStore;
    note: (message: string) => void;
    dataDir: string;
    state: SubpluginStateStore;
    db?: DbHandle;
    hub: ChatHub;
    chatLog: ChatLog;
    chatOf: (scope: string) => ChatLog;
    accounts: AccountRegistry;
    isOwnerScope?: (scope: string) => boolean;
    actions: ActionRegistry;
    ledger: Ledger;
    debug?: DebugLog;
}
export interface SubpluginRuntime {
    chat: SubpluginChatApi;
    actions: ActionRegistry;
    api: SubpluginsApi;
    lastChannel: LastChannel;
    outbound: OutboundChannel;
}
export declare function createSubpluginRuntime(deps: SubpluginRuntimeDeps): SubpluginRuntime;
