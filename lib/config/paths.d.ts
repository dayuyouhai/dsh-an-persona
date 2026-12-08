import { dshHome } from '../core/paths.js';
export { dshHome };
export interface ResolvedDataDir {
    dir: string;
    fallbackFrom?: string;
    fallbackError?: string;
}
export declare function defaultDataDir(): string;
export declare function resolveDataDir(configured: string): ResolvedDataDir;
