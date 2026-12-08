import type { SubpluginChatMessage } from './subplugin.js';
export interface ChatHub {
    publish(message: SubpluginChatMessage): void;
    subscribe(listener: (message: SubpluginChatMessage) => void): () => void;
    dispose(): void;
}
export declare function createChatHub(onError?: (message: string) => void): ChatHub;
