import type { ObjectIndex, ObjectRoute } from './object_index.js';
export interface RouteOptions {
    text: string;
    now: number;
    prevUserText?: string;
}
export declare function routeObject(index: ObjectIndex, options: RouteOptions): ObjectRoute;
