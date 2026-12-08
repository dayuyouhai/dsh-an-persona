import { type Guard } from './base.js';
export interface RateLimitOptions {
    windowMs: number;
    maxSpeaks: number;
}
export declare const DEFAULT_RATE_LIMIT: RateLimitOptions;
export declare function createRateLimitGuard(options?: RateLimitOptions): Guard;
