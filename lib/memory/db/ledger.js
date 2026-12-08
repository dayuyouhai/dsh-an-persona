export const LEDGER_KEYS = {
    wake: 'ledger:wake',
    consolidation: 'ledger:consolidation',
    marks: 'ledger:marks',
    maintenance: 'ledger:maintenance',
    learn: 'ledger:learn',
    learnTopics: 'ledger:learn-topics',
    learnLocal: 'ledger:learn-local',
    lastChannel: 'ledger:last-channel',
    life: 'ledger:life',
    lifeState: 'ledger:life-state',
    learnMerge: 'ledger:learn-merge',
    reject: 'ledger:reject',
};
function errorText(error) {
    return error instanceof Error ? error.message : String(error);
}
function decode(raw, key) {
    const parsed = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
        throw new Error(`账本 ${key} 不是对象`);
    }
    return parsed;
}
export function createLedger(handle) {
    const memory = new Map();
    let readError = '';
    let writeError = '';
    const rawOf = (key) => {
        if (handle === undefined)
            return memory.get(key);
        const row = handle.db.prepare('SELECT value FROM meta WHERE key = ?').get(key);
        const raw = row?.['value'];
        return typeof raw === 'string' ? raw : undefined;
    };
    const read = (key) => {
        try {
            const raw = rawOf(key);
            return raw === undefined ? undefined : decode(raw, key);
        }
        catch (error) {
            readError = `账本读取失败（${key}）：${errorText(error)}`;
            return undefined;
        }
    };
    const writeRaw = (key, raw) => {
        if (handle === undefined) {
            memory.set(key, raw);
            return;
        }
        handle.db
            .prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
            .run(key, raw);
    };
    return {
        read,
        update(key, work) {
            let result;
            const apply = () => {
                const raw = rawOf(key);
                const current = raw === undefined ? undefined : decode(raw, key);
                result = work(current);
                writeRaw(key, JSON.stringify(result));
            };
            try {
                if (handle === undefined)
                    apply();
                else
                    handle.transact(apply);
                writeError = '';
                return result;
            }
            catch (error) {
                writeError = `账本写入失败（${key}）：${errorText(error)}`;
                return undefined;
            }
        },
        problems() {
            const problems = [];
            if (handle === undefined) {
                problems.push('账本库不可用：唤醒冷却与整理水位只在内存生效，重启后会重算');
            }
            if (writeError !== '')
                problems.push(writeError);
            if (readError !== '')
                problems.push(readError);
            return problems;
        },
    };
}
