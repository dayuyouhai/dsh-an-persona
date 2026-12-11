import type { HostAdmit, HttpRequestLike, HttpResponseLike } from '../../core/types.js';
export declare const API_PREFIX = "/api/dsh-an-persona";
export declare function isSameOrigin(req: HttpRequestLike): boolean;
export declare function isAdmitted(req: HttpRequestLike, hostAdmit?: HostAdmit): boolean;
export declare function sendJson(res: HttpResponseLike, status: number, body: unknown): void;
export declare function readLimit(url: URL, fallback: number): number;
export declare function readJsonBody(req: HttpRequestLike, maxBytes?: number): Promise<unknown>;
export declare function readBinaryBody(req: HttpRequestLike, maxBytes: number): Promise<{
    ok: true;
    bytes: Uint8Array;
} | {
    ok: false;
    reason: 'body-too-large';
}>;
export declare function headerOf(req: HttpRequestLike, name: string): string | undefined;
export declare function decodeHeaderText(raw: string | undefined): string | undefined;
