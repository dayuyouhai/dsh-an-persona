import { createPortRegistry } from './kernel/ports/registry.js';
export function createRuntimePorts(deps) {
    const ports = createPortRegistry();
    ports.register('initiative', { wake: deps.wake });
    ports.register('diary', deps.diary);
    ports.register('day', deps.day);
    ports.register('memory', {
        consolidation: deps.consolidation,
        liveSession: deps.liveSession,
        ...(deps.cardRepair === undefined ? {} : { cardRepair: deps.cardRepair }),
        ...(deps.cardBackfill === undefined ? {} : { cardBackfill: deps.cardBackfill }),
        ...(deps.calibrationBackfill === undefined ? {} : { calibrationBackfill: deps.calibrationBackfill }),
        ...(deps.mindEvolve === undefined ? {} : { mindEvolve: deps.mindEvolve }),
    });
    ports.register('dialogue', { idle: deps.idle });
    const autoLearn = deps.autoLearn;
    const learnMerge = deps.learnMerge;
    if (autoLearn !== undefined || learnMerge !== undefined) {
        ports.register('knowledge', {
            ...(autoLearn === undefined
                ? {}
                : {
                    autoLearn: {
                        dueAt: () => autoLearn.dueAt(),
                        check: async () => { await autoLearn.check(); },
                    },
                }),
            ...(learnMerge === undefined
                ? {}
                : {
                    learnMerge: {
                        dueAt: () => learnMerge.dueAt(),
                        run: () => learnMerge.run(),
                    },
                }),
        });
    }
    const factGuard = deps.factGuard;
    if (factGuard !== undefined)
        ports.register('audit', { run: () => factGuard.runNow() });
    return ports;
}
export function registerOpsPort(ports, port) {
    ports.register('ops', port);
}
