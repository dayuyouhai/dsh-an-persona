import type { ChatHub } from './core/chat_hub.js';
import type { ChatLog } from './ui/host/chat_log.js';
import type { SubpluginChatApi } from './core/subplugin.js';
import type { DebugLog } from './memory/debug_log.js';
export interface SubpluginChatDeps {
    ownerLog: ChatLog;
    chatOf: (scope: string) => ChatLog;
    hub: ChatHub;
    note: (message: string) => void;
    debug?: DebugLog;
}
export declare function createSubpluginChat(deps: SubpluginChatDeps): SubpluginChatApi;
