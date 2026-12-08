import { type UpdateApi } from '../core/update_contract.js';
interface FetchResponse {
    ok: boolean;
    status: number;
    json(): Promise<unknown>;
    headers?: {
        get(name: string): string | null;
    };
}
type FetchLike = (url: string, init?: {
    headers?: Record<string, string>;
    signal?: AbortSignal;
}) => Promise<FetchResponse>;
export interface UpdateServiceOptions {
    local: string;
    dataDir: string;
    fetch?: FetchLike;
    now?: () => number;
    everyMs?: number;
    backoffMs?: number;
    timeoutMs?: number;
    cacheFile?: string;
}
export declare function createUpdateService(options: UpdateServiceOptions): UpdateApi;
export {};
