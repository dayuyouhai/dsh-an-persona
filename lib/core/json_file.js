import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync, } from 'node:fs';
import { dirname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
export function createJsonFile() {
    const ensureParent = (file) => {
        mkdirSync(dirname(file), { recursive: true });
    };
    return {
        exists: (file) => existsSync(file),
        read(file) {
            if (!existsSync(file))
                return undefined;
            try {
                return JSON.parse(readFileSync(file, 'utf8'));
            }
            catch {
                return undefined;
            }
        },
        writeAtomic(file, value) {
            ensureParent(file);
            const temp = join(dirname(file), `.tmp-${randomUUID().slice(0, 8)}`);
            writeFileSync(temp, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
            try {
                renameSync(temp, file);
            }
            catch (error) {
                try {
                    unlinkSync(temp);
                }
                catch {
                }
                throw error;
            }
        },
        remove(file) {
            if (!existsSync(file))
                return false;
            try {
                unlinkSync(file);
                return true;
            }
            catch {
                return false;
            }
        },
    };
}
