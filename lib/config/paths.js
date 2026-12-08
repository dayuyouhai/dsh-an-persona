import { mkdirSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';
import { dshHome } from '../core/paths.js';
export { dshHome };
export function defaultDataDir() {
    return join(dshHome(), 'persona');
}
export function resolveDataDir(configured) {
    const trimmed = configured.trim();
    const dir = trimmed === ''
        ? defaultDataDir()
        : isAbsolute(trimmed) ? resolve(trimmed) : resolve(process.cwd(), trimmed);
    try {
        mkdirSync(dir, { recursive: true });
        return { dir };
    }
    catch (error) {
        const fallback = defaultDataDir();
        mkdirSync(fallback, { recursive: true });
        return {
            dir: fallback,
            fallbackFrom: dir,
            fallbackError: error instanceof Error ? error.message : String(error),
        };
    }
}
