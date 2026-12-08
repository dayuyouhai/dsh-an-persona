import { MODULE_IDS, } from './contracts/module.js';
const KERNEL = ['identity', 'dialogue'];
function invalid(message) {
    throw new Error(`module-manifest-invalid: ${message}`);
}
function validate(modules) {
    const seen = new Set();
    const orders = new Set();
    for (const module of modules) {
        if (!MODULE_IDS.includes(module.id))
            invalid(`unknown id ${module.id}`);
        if (seen.has(module.id))
            invalid(`duplicate id ${module.id}`);
        if (orders.has(module.order))
            invalid(`duplicate order ${module.order}`);
        seen.add(module.id);
        orders.add(module.order);
    }
    for (const module of modules) {
        for (const dependency of [...module.requires, ...(module.setupRequires ?? []), ...(module.startRequires ?? []), ...(module.optional ?? [])]) {
            if (KERNEL.includes(dependency))
                continue;
            if (!seen.has(dependency))
                invalid(`${module.id} requires unknown ${dependency}`);
        }
    }
    const visiting = new Set();
    const done = new Set();
    const visit = (id) => {
        if (done.has(id))
            return;
        if (visiting.has(id))
            invalid(`dependency cycle at ${id}`);
        visiting.add(id);
        const module = modules.find((item) => item.id === id);
        for (const dependency of [...(module?.requires ?? []), ...(module?.setupRequires ?? []), ...(module?.startRequires ?? [])]) {
            if (KERNEL.includes(dependency))
                continue;
            visit(dependency);
        }
        visiting.delete(id);
        done.add(id);
    };
    for (const module of modules)
        visit(module.id);
}
export function createModuleRegistry(options) {
    validate(options.modules);
    const byId = new Map(options.modules.map((module) => [module.id, module]));
    const jobOwner = new Map();
    const promptOwner = new Map();
    for (const module of options.modules) {
        for (const jobId of module.jobIds ?? []) {
            if (jobOwner.has(jobId))
                invalid(`duplicate job ${jobId}`);
            jobOwner.set(jobId, module.id);
        }
        for (const promptId of module.promptIds ?? []) {
            if (promptOwner.has(promptId))
                invalid(`duplicate prompt ${promptId}`);
            promptOwner.set(promptId, module.id);
        }
    }
    let frozen = false;
    let running;
    const ordered = () => {
        const preferred = running?.order ?? options.settings.current().order ?? [];
        const rank = new Map();
        preferred.forEach((id, index) => rank.set(id, index));
        return [...options.modules].sort((left, right) => {
            const leftRank = rank.get(left.id);
            const rightRank = rank.get(right.id);
            if (leftRank !== undefined || rightRank !== undefined) {
                if (leftRank === undefined)
                    return 1;
                if (rightRank === undefined)
                    return -1;
                if (leftRank !== rightRank)
                    return leftRank - rightRank;
            }
            return left.order - right.order;
        });
    };
    const disabledSet = () => new Set(running?.disabled ?? options.settings.current().disabled);
    const pendingDisabledSet = () => new Set(options.settings.current().disabled);
    const pendingRestart = (id) => {
        if (running === undefined)
            return false;
        const current = options.settings.current();
        const wasDisabled = new Set(running.disabled).has(id);
        const nowDisabled = new Set(current.disabled).has(id);
        const wasOrder = running.order?.indexOf(id) ?? -1;
        const nowOrder = current.order?.indexOf(id) ?? -1;
        return wasDisabled !== nowDisabled || wasOrder !== nowOrder;
    };
    const dependentsOf = (id, disabled = disabledSet()) => {
        return options.modules
            .filter((module) => !disabled.has(module.id) && module.requires.includes(id))
            .map((module) => module.id);
    };
    const statusOf = (module, seen = new Set()) => {
        if (disabledSet().has(module.id))
            return { status: 'disabled', missing: [] };
        if (seen.has(module.id))
            return { status: 'blocked', missing: [...module.requires] };
        const nextSeen = new Set(seen).add(module.id);
        const missing = module.requires.filter((dependency) => {
            if (KERNEL.includes(dependency))
                return false;
            const target = byId.get(dependency);
            if (target === undefined)
                return true;
            return statusOf(target, nextSeen).status !== 'enabled';
        });
        return missing.length === 0 ? { status: 'enabled', missing: [] } : { status: 'blocked', missing };
    };
    const viewOf = (module) => {
        const state = statusOf(module);
        const dependents = dependentsOf(module.id);
        return {
            ...module,
            status: state.status,
            ...(state.missing.length === 0 ? {} : { missing: state.missing }),
            ...(dependents.length === 0 ? {} : { dependents }),
            ...(pendingRestart(module.id) ? { pendingRestart: true } : {}),
        };
    };
    const api = {
        manifest: () => ordered().map(viewOf),
        get: (id) => {
            const module = byId.get(id);
            return module === undefined ? undefined : viewOf(module);
        },
        enabled: (id) => {
            const module = byId.get(id);
            return module !== undefined && viewOf(module).status === 'enabled';
        },
        enabledForJob: (jobId) => {
            const owner = jobOwner.get(jobId);
            return owner === undefined ? true : api.enabled(owner);
        },
        enabledForPrompt: (promptId) => {
            const owner = promptOwner.get(promptId);
            return owner === undefined ? true : api.enabled(owner);
        },
        setEnabled: (id, enabled, change = {}) => {
            const module = byId.get(id);
            if (module === undefined)
                return { ok: false, error: 'unknown-module' };
            const current = options.settings.current();
            const disabled = pendingDisabledSet();
            if (enabled) {
                const missing = module.requires.filter((dependency) => {
                    if (KERNEL.includes(dependency))
                        return false;
                    const target = byId.get(dependency);
                    return target === undefined || disabled.has(dependency);
                });
                if (missing.length > 0)
                    return { ok: false, error: 'dependency-disabled', missing };
                disabled.delete(id);
            }
            else {
                if (disabled.has(id))
                    return { ok: true, ...(frozen ? { restartRequired: true } : {}) };
                const dependents = dependentsOf(id, disabled);
                if (dependents.length > 0 && change.cascade !== true) {
                    return { ok: false, error: 'blocked-by-dependents', dependents };
                }
                disabled.add(id);
                if (change.cascade === true) {
                    const queue = [...dependents];
                    while (queue.length > 0) {
                        const next = queue.shift();
                        if (next === undefined || disabled.has(next))
                            continue;
                        disabled.add(next);
                        queue.push(...dependentsOf(next, disabled));
                    }
                }
            }
            const result = options.settings.save({
                disabled: [...disabled],
                ...(current.order === undefined ? {} : { order: current.order }),
                ...(current.prompt === undefined ? {} : { prompt: current.prompt }),
                ...(current.promptDisabled === undefined ? {} : { promptDisabled: current.promptDisabled }),
                ...(current.promptText === undefined ? {} : { promptText: current.promptText }),
            });
            return result.ok ? { ok: true, ...(frozen ? { restartRequired: true } : {}) } : { ok: false, error: 'save-failed' };
        },
        setOrder: (order) => {
            const current = options.settings.current();
            const known = new Set(options.modules.map((module) => module.id));
            const normalized = [...new Set(order.filter((id) => known.has(id)))];
            const result = options.settings.save({
                disabled: [...current.disabled],
                ...(normalized.length === 0 ? {} : { order: normalized }),
                ...(current.prompt === undefined ? {} : { prompt: current.prompt }),
                ...(current.promptDisabled === undefined ? {} : { promptDisabled: current.promptDisabled }),
                ...(current.promptText === undefined ? {} : { promptText: current.promptText }),
            });
            return result.ok ? { ok: true, ...(frozen ? { restartRequired: true } : {}) } : { ok: false, error: 'save-failed' };
        },
        freeze: () => {
            const current = options.settings.current();
            running = {
                disabled: [...current.disabled],
                ...(current.order === undefined ? {} : { order: [...current.order] }),
            };
            frozen = true;
        },
        frozen: () => frozen,
    };
    return api;
}
