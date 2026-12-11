export interface SubpluginEntry {
    id: string;
    title: string;
    module: string;
    enabled: boolean;
    config?: unknown;
    dir?: string;
    version?: string;
    description?: string;
    source?: 'upload' | 'builtin' | 'link';
    qrLogin?: {
        kind: 'wechat' | 'qq';
        label: string;
    };
}
export type SubpluginState = 'disabled' | 'loading' | 'mounted' | 'error';
export interface SubpluginStatus {
    id: string;
    state: SubpluginState;
    reason?: string;
}
export interface SubpluginManifest {
    id: string;
    title: string;
    version?: string;
    description?: string;
    entry: string;
    config?: unknown;
    qrLogin?: {
        kind: 'wechat' | 'qq';
        label: string;
    };
    capabilities: string[];
}
export interface SubpluginActionContext {
    scope: string;
    turnId?: string;
    now: number;
}
export interface SubpluginActionDef {
    name: string;
    description: string;
    parameters?: Record<string, string>;
    run(args: Record<string, unknown>, context: SubpluginActionContext): unknown;
}
export interface SubpluginChatMessage {
    id: string;
    at: string;
    role: 'user' | 'persona';
    text: string;
    scope: string;
    src?: 'wake';
    source?: string;
}
export interface SubpluginChatApi {
    history(scope?: string, options?: {
        limit?: number;
        before?: string;
    }): {
        messages: SubpluginChatMessage[];
        hasMore: boolean;
    };
    send(scope: string | undefined, text: string, options?: {
        why?: string;
        src?: 'wake';
        source?: string;
    }): SubpluginChatMessage | undefined;
    onMessage(listener: (message: SubpluginChatMessage) => void): () => void;
}
export interface SubpluginDataApi {
    store: {
        read(key: string): unknown;
        write(key: string, value: unknown): void;
        remove(key: string): void;
        keys(): string[];
    };
}
export interface ObservedAccount {
    pluginId: string;
    who: string;
    label?: string;
    firstSeenAt: string;
    lastSeenAt: string;
}
export interface AccountRegistry {
    observe(input: {
        pluginId: string;
        who: string;
        label?: string;
    }): void;
    list(): ObservedAccount[];
    claimOwner(input: {
        who: string;
        why: string;
    }): boolean;
    isOwnerLinked(who: string): boolean;
}
export interface SubpluginAccountsApi {
    observe(input: {
        who: string;
        label?: string;
    }): void;
    isOwnerLinked(who: string): boolean;
}
export interface SubpluginRuntime {
    id: string;
    title: string;
    version: string;
    packageDir: string;
    chat: SubpluginChatApi;
    actions: {
        register(def: SubpluginActionDef): () => void;
    };
    data: SubpluginDataApi;
    accounts: SubpluginAccountsApi;
    log(message: string): void;
}
export declare const SUBPLUGIN_PACKAGE_MAX_BYTES: number;
