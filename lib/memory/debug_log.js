import { readdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
export const DEBUG_KINDS = ['turn', 'consolidate', 'wake', 'learn', 'recall', 'api', 'action', 'subplugin', 'event', 'lifecycle', 'error'];
export const DEBUG_KIND_LABELS = {
    turn: '对话',
    consolidate: '整理',
    wake: '唤醒',
    learn: '学问',
    recall: '检索',
    api: '面板接口',
    action: '动作',
    subplugin: '子插件',
    event: '事件',
    lifecycle: '生命周期',
    error: '错误',
};
export const BEHAVIOR_KINDS = ['api', 'action', 'subplugin', 'event', 'lifecycle'];
export function flushBootNotes(deps, notes) {
    if (notes.length === 0)
        return;
    deps.trace(notes.join(' | '));
    for (const message of notes)
        deps.log.write({ at: new Date().toISOString(), kind: 'error', name: message.slice(0, 300) });
}
export function writeBehavior(debug, kind, fields) {
    if (debug === undefined)
        return;
    debug.write({
        at: new Date().toISOString(),
        kind,
        traceId: `b-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        ...fields,
    });
}
export const DEBUG_DEFAULT_ENABLED = false;
function pad(value) {
    return value < 10 ? `0${value}` : String(value);
}
function dayOf(date) {
    return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
}
export function createDebugLog(options) {
    const { dir, store, now, settings } = options;
    const readSettings = () => {
        const raw = settings.read('debug');
        if (raw === undefined || typeof raw !== 'object')
            return DEBUG_DEFAULT_ENABLED;
        return typeof raw.enabled === 'boolean' ? raw.enabled : DEBUG_DEFAULT_ENABLED;
    };
    let enabled = readSettings();
    const listFiles = () => {
        try {
            return readdirSync(dir)
                .filter((name) => name.endsWith('.jsonl'))
                .map((name) => {
                const bytes = store.byteSize(join(dir, name));
                return { name, bytes };
            })
                .sort((left, right) => left.name.localeCompare(right.name));
        }
        catch {
            return [];
        }
    };
    return {
        enabled: () => enabled,
        setEnabled(value) {
            enabled = value;
            settings.save('debug', { enabled });
            return enabled;
        },
        write(entry) {
            if (!enabled)
                return;
            store.append(join(dir, `${dayOf(now())}.jsonl`), entry);
        },
        recent(limit, kind) {
            if (limit <= 0)
                return [];
            const files = listFiles();
            const picked = [];
            for (let index = files.length - 1; index >= 0 && picked.length < limit; index -= 1) {
                const file = files[index];
                if (file === undefined)
                    continue;
                const path = join(dir, file.name);
                const rows = kind === undefined
                    ? store.readTail(path, limit)
                    : typeof store.readTailWhere === 'function'
                        ? store.readTailWhere(path, limit, (entry) => entry.kind === kind)
                        : store.readTail(path, limit * 20).filter((entry) => entry.kind === kind);
                picked.unshift(...rows);
            }
            return picked.slice(-limit);
        },
        clear() {
            let removed = 0;
            let bytes = 0;
            for (const file of listFiles()) {
                try {
                    unlinkSync(join(dir, file.name));
                    removed += 1;
                    bytes += file.bytes;
                }
                catch {
                }
            }
            return { removed, bytes };
        },
        status() {
            const files = listFiles();
            return {
                enabled,
                bytes: files.reduce((sum, file) => sum + file.bytes, 0),
                files,
                maxBytes: null,
            };
        },
    };
}
