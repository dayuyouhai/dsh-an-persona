import type { HttpRequestLike, HttpResponseLike } from '../../core/types.js';
import type { ModuleId } from './module.js';
export type RouteOwner = ModuleId | 'kernel';
export type RouteMethod = 'GET' | 'POST' | '*';
export interface RouteContext {
    method: string;
    path: string;
    url: URL;
}
export type RouteHandler = (req: HttpRequestLike, res: HttpResponseLike, ctx: RouteContext) => boolean | Promise<boolean>;
export interface RouteSpec {
    id: string;
    owner: RouteOwner;
    method: RouteMethod;
    path: string;
    prefix?: boolean;
    handler: RouteHandler;
}
export interface RouteRegistry {
    register(spec: RouteSpec): void;
    freeze(): void;
    frozen(): boolean;
    match(method: string, path: string): RouteSpec | undefined;
    all(): readonly RouteSpec[];
    countOf(owner: RouteOwner): number;
}
