export declare function withRunSignal<T>(signal: AbortSignal, work: () => T): T;
export declare function currentRunSignal(): AbortSignal | undefined;
export declare function throwIfAborted(signal?: AbortSignal | undefined): void;
