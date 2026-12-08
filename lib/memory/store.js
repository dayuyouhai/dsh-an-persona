import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync, } from 'node:fs';
import { dirname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
export function createJsonlStore() {
    const ensureParent = (file) => {
        mkdirSync(dirname(file), { recursive: true });
    };
    const readTailWhere = (file, limit, predicate) => {
        if (!existsSync(file))
            return [];
        const text = readFileSync(file, 'utf8');
        if (text === '')
            return [];
        const lines = text.split('\n');
        const out = [];
        for (let index = lines.length - 1; index >= 0 && out.length < limit; index -= 1) {
            const line = lines[index];
            if (line === undefined || line.trim() === '')
                continue;
            try {
                const record = JSON.parse(line);
                if (predicate(record))
                    out.push(record);
            }
            catch {
            }
        }
        return out.reverse();
    };
    return {
        append(file, record) {
            ensureParent(file);
            appendFileSync(file, `${JSON.stringify(record)}\n`, 'utf8');
        },
        readTail(file, limit) {
            return readTailWhere(file, limit, () => true);
        },
        readTailWhere,
        writeJsonAtomic(file, value) {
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
        readJson(file) {
            if (!existsSync(file))
                return undefined;
            try {
                return JSON.parse(readFileSync(file, 'utf8'));
            }
            catch {
                return undefined;
            }
        },
        probeWritable(dir) {
            try {
                mkdirSync(dir, { recursive: true });
                const probe = join(dir, `.probe-${randomUUID().slice(0, 8)}`);
                writeFileSync(probe, 'ok', 'utf8');
                unlinkSync(probe);
                return true;
            }
            catch {
                return false;
            }
        },
        byteSize(file) {
            try {
                return statSync(file).size;
            }
            catch {
                return 0;
            }
        },
    };
}
