const KERNEL = new Set(['identity', 'dialogue']);
function fail(message) {
    throw new Error(`module-host: ${message}`);
}
export function createModuleHost(modules) {
    const byId = new Map(modules.map((module) => [module.id, module]));
    const built = new Map();
    const order = [...modules].sort((left, right) => left.order - right.order);
    const started = [];
    const startedIds = new Set();
    let frozen = false;
    const unwind = (entries) => {
        for (const entry of [...entries].reverse()) {
            entry.manifest.stop?.(entry.handle);
            for (const cleanup of [...entry.cleanups].reverse())
                cleanup();
        }
    };
    return {
        setup(id, create) {
            if (frozen)
                fail(`frozen: ${id}`);
            const manifest = byId.get(id);
            if (manifest === undefined)
                fail(`unknown: ${id}`);
            if (built.has(id))
                fail(`duplicate: ${id}`);
            for (const dependency of manifest.setupRequires ?? manifest.requires) {
                if (KERNEL.has(dependency))
                    continue;
                if (!built.has(dependency))
                    fail(`order: ${id} requires ${dependency}`);
            }
            const handle = create();
            built.set(id, handle);
            return handle;
        },
        start(context) {
            if (frozen)
                fail('started');
            frozen = true;
            for (const manifest of order) {
                if (!built.has(manifest.id))
                    continue;
                for (const dependency of manifest.startRequires ?? manifest.requires) {
                    if (KERNEL.has(dependency))
                        continue;
                    if (!startedIds.has(dependency)) {
                        unwind(started);
                        started.length = 0;
                        fail(`start-order: ${manifest.id} requires ${dependency}`);
                    }
                }
                const handle = built.get(manifest.id);
                const cleanups = [];
                const ctx = {
                    id: manifest.id,
                    clock: context.clock,
                    ports: context.ports,
                    effects: { onDispose: (effect) => { cleanups.push(effect); } },
                };
                try {
                    const cleanup = manifest.start?.(handle, ctx);
                    if (typeof cleanup === 'function')
                        cleanups.push(cleanup);
                }
                catch (error) {
                    manifest.stop?.(handle);
                    for (const cleanup of [...cleanups].reverse())
                        cleanup();
                    unwind(started);
                    started.length = 0;
                    startedIds.clear();
                    fail(`start-failed: ${manifest.id}: ${error instanceof Error ? error.message : String(error)}`);
                }
                started.push({ manifest, handle, cleanups });
                startedIds.add(manifest.id);
            }
        },
        stop() {
            frozen = true;
            unwind(started);
            started.length = 0;
            startedIds.clear();
        },
    };
}
