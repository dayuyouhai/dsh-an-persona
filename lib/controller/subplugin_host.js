function reasonOf(error) {
    return error instanceof Error ? error.message : String(error);
}
function pluginOf(loaded) {
    const root = typeof loaded === 'object' && loaded !== null ? loaded : undefined;
    const candidate = root !== undefined && 'default' in root ? root.default : loaded;
    if (typeof candidate === 'function')
        return candidate;
    if (typeof candidate === 'object' && candidate !== null && typeof candidate.apply === 'function') {
        return candidate;
    }
    throw new Error('module-has-no-plugin');
}
function callDispose(handle) {
    if (typeof handle === 'function') {
        handle();
        return;
    }
    if (typeof handle !== 'object' || handle === null)
        return;
    const dispose = handle.dispose;
    if (typeof dispose === 'function')
        dispose.call(handle);
}
export function createSubpluginHost(deps) {
    const mounted = new Map();
    const statuses = new Map();
    let queue = Promise.resolve();
    let disposed = false;
    const snapshot = () => [...statuses.values()];
    const unmount = (id) => {
        const dispose = mounted.get(id);
        if (dispose === undefined)
            return;
        mounted.delete(id);
        try {
            dispose();
        }
        catch (error) {
            deps.note?.(`subplugin:dispose:${id}:${reasonOf(error)}`);
        }
        try {
            deps.onUnmount?.(id);
        }
        catch (error) {
            deps.note?.(`subplugin:unmount:${id}:${reasonOf(error)}`);
        }
    };
    const run = async (entries) => {
        if (disposed)
            return snapshot();
        const alive = new Set();
        for (const entry of entries) {
            if (!entry.enabled) {
                unmount(entry.id);
                statuses.set(entry.id, { id: entry.id, state: 'disabled' });
                continue;
            }
            alive.add(entry.id);
            if (mounted.has(entry.id)) {
                statuses.set(entry.id, { id: entry.id, state: 'mounted' });
                continue;
            }
            statuses.set(entry.id, { id: entry.id, state: 'loading' });
            try {
                const loaded = await deps.load(entry.module);
                const handle = deps.mount(pluginOf(loaded), entry.config, entry);
                mounted.set(entry.id, () => callDispose(handle));
                statuses.set(entry.id, { id: entry.id, state: 'mounted' });
            }
            catch (error) {
                const reason = reasonOf(error);
                statuses.set(entry.id, { id: entry.id, state: 'error', reason });
                deps.note?.(`subplugin:${entry.id}:${reason}`);
            }
        }
        for (const id of [...mounted.keys()]) {
            if (!alive.has(id))
                unmount(id);
        }
        for (const id of [...statuses.keys()]) {
            if (!entries.some((entry) => entry.id === id))
                statuses.delete(id);
        }
        return snapshot();
    };
    return {
        sync(entries) {
            const next = queue.then(() => run(entries));
            queue = next.catch(() => undefined);
            return next;
        },
        status: snapshot,
        unmount(id) {
            unmount(id);
            statuses.delete(id);
        },
        dispose() {
            disposed = true;
            for (const id of [...mounted.keys()])
                unmount(id);
            statuses.clear();
        },
    };
}
