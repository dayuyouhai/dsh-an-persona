import { writeBehavior } from '../../memory/debug_log.js';
const NAME = /^[a-z][a-z0-9_.-]{0,39}$/;
const RESERVED = new Set(['silent', 'speak', 'lookup', 'call']);
const DESC_MAX = 160;
const PARAM_MAX = 10;
const PARAM_NAME = /^[a-zA-Z_][a-zA-Z0-9_-]{0,31}$/;
const ACTION_LIMIT = 32;
const RESULT_MAX = 2000;
function argsSummary(args) {
    const keys = Object.keys(args).slice(0, 6);
    return keys.length === 0 ? '' : `参数：${keys.join('、')}`;
}
function reasonOf(error) {
    return error instanceof Error ? error.message : String(error);
}
function textOf(value, max) {
    if (typeof value !== 'string')
        return undefined;
    const text = value.trim();
    return text === '' || text.length > max ? undefined : text;
}
function parametersOf(value) {
    if (value === undefined)
        return undefined;
    if (typeof value !== 'object' || value === null || Array.isArray(value))
        throw new Error('bad-action-parameters');
    const out = {};
    const entries = Object.entries(value).slice(0, PARAM_MAX);
    for (const [key, raw] of entries) {
        const text = textOf(raw, 80);
        if (!PARAM_NAME.test(key) || text === undefined)
            throw new Error('bad-action-parameters');
        out[key] = text;
    }
    return Object.keys(out).length === 0 ? undefined : out;
}
function render(value) {
    if (value === undefined || value === null)
        return '（做完了）';
    const text = typeof value === 'string' ? value.trim() : JSON.stringify(value);
    if (text === undefined || text === '')
        return '（做完了）';
    return text.length > RESULT_MAX ? `${text.slice(0, RESULT_MAX)}…` : text;
}
export function createActionRegistry(options = {}) {
    const entries = new Map();
    return {
        register(def, owner) {
            const name = typeof def?.name === 'string' ? def.name.trim() : '';
            if (!NAME.test(name) || RESERVED.has(name))
                throw new Error('bad-action-name');
            const description = textOf(def.description, DESC_MAX);
            if (description === undefined)
                throw new Error('bad-action-description');
            if (typeof def.run !== 'function')
                throw new Error('bad-action-run');
            if (entries.has(name))
                throw new Error('duplicate-action-name');
            if (entries.size >= ACTION_LIMIT)
                throw new Error('action-limit');
            const parameters = parametersOf(def.parameters);
            const entry = {
                def: { name, description, run: def.run, ...(parameters === undefined ? {} : { parameters }) },
                owner,
            };
            entries.set(name, entry);
            return () => {
                if (entries.get(name) === entry)
                    entries.delete(name);
            };
        },
        list() {
            if (options.enabled?.() === false)
                return [];
            return [...entries.values()].map(({ def }) => ({
                name: def.name,
                description: def.description,
                ...(def.parameters === undefined ? {} : { parameters: def.parameters }),
            }));
        },
        async run(name, args, context) {
            if (options.enabled?.() === false) {
                return { ok: false, line: '（工具模块没有启用）' };
            }
            const started = Date.now();
            const entry = entries.get(name);
            if (entry === undefined) {
                const result = { ok: false, line: `（没有这个动作：${name}）` };
                writeBehavior(options.debug, 'action', { name, ok: false, ms: Date.now() - started, detail: result.line.slice(0, 160) });
                return result;
            }
            try {
                const line = render(await entry.def.run(args ?? {}, context));
                writeBehavior(options.debug, 'action', {
                    name,
                    ok: true,
                    ms: Date.now() - started,
                    ...(argsSummary(args).length === 0 ? {} : { detail: argsSummary(args) }),
                });
                return { ok: true, line };
            }
            catch (error) {
                const line = `（动作 ${name} 没做成：${reasonOf(error)}）`;
                writeBehavior(options.debug, 'action', { name, ok: false, ms: Date.now() - started, detail: line.slice(0, 160) });
                return { ok: false, line };
            }
        },
        dropOwner(owner) {
            for (const [name, entry] of entries) {
                if (entry.owner === owner)
                    entries.delete(name);
            }
        },
        dispose() {
            entries.clear();
        },
    };
}
