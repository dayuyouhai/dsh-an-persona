type RecordLike = Record<string, unknown>;
type FetchResponse = {
    ok: boolean;
    status: number;
    json(): Promise<unknown>;
};
export type QrFetch = (url: string, init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    signal?: AbortSignal;
}) => Promise<FetchResponse>;
export type QrStatus = 'wait' | 'scanned' | 'confirmed' | 'expired';
export type QrPollResult = {
    ok: true;
    status: QrStatus;
    config?: Record<string, string>;
    message?: string;
} | {
    ok: false;
    code: string;
};
export interface QrAdapter {
    kind: 'wechat' | 'qq';
    start(input: {
        config: RecordLike;
        fetchImpl: QrFetch;
    }): Promise<{
        url: string;
        state: unknown;
    }>;
    poll(input: {
        config: RecordLike;
        state: unknown;
        fetchImpl: QrFetch;
    }): Promise<QrPollResult>;
}
export type QrStartResult = {
    ok: true;
    session: string;
    kind: 'wechat' | 'qq';
    url: string;
    svg: string;
    expiresInMs: number;
} | {
    ok: false;
    code: string;
};
interface QrLoginOptions {
    getConfig(id: string): RecordLike | undefined;
    loadAdapter(id: string): Promise<QrAdapter | undefined>;
    fetchImpl?: QrFetch;
    now?: () => number;
    randomId?: () => string;
}
export interface QrLoginApi {
    start(id: unknown): Promise<QrStartResult>;
    poll(id: unknown, session: unknown): Promise<QrPollResult>;
    cancel(session: unknown): void;
}
export declare function createQrLogin(options: QrLoginOptions): QrLoginApi;
export {};
