import type { RouteOwner, RouteRegistry } from '../contracts/routes.js';
export interface RouteRegistryOptions {
    enabled?: (owner: RouteOwner) => boolean;
}
export declare function createRouteRegistry(options?: RouteRegistryOptions): RouteRegistry;
