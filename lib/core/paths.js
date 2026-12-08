import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
export const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export function dshHome() {
    const fromEnv = process.env['DSH_HOME'];
    if (typeof fromEnv === 'string' && fromEnv.trim() !== '')
        return resolve(fromEnv.trim());
    return join(homedir(), '.dsh');
}
