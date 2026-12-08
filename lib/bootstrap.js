import { EVENTS } from './core/events.js';
export function registerBootstrap(deps) {
    const { ctx, tracer, bus } = deps;
    ctx.provide('persona.state', Object.freeze({
        version: deps.version,
        startedAt: deps.startedAt,
        config: deps.config,
        dataDir: deps.dataDir,
        schemaLoaded: deps.schemaLoaded,
        trace: (limit) => tracer.snapshot(limit ?? 50),
        stats: () => tracer.stats(),
        notes: () => [...deps.notes],
        pipelineState: deps.pipelineState,
        doctor: deps.doctor,
    }));
    ctx.provide('persona.ingress', Object.freeze(deps.ingress));
    if (deps.chat !== undefined)
        ctx.provide('persona.chat', Object.freeze(deps.chat));
    if (deps.actions !== undefined) {
        ctx.provide('persona.actions', Object.freeze({
            list: () => deps.actions?.list() ?? [],
            run: (name, args, context) => deps.actions?.run(name, args, context) ?? Promise.resolve({ ok: false, line: '（没有动作表）' }),
        }));
    }
    const boot = tracer.begin('timer');
    boot.action = { kind: 'silent' };
    boot.memory = { appended: ['boot'] };
    tracer.commit(boot);
    bus.emit(EVENTS.traceRecorded, { id: boot.id, phase: 'boot' });
}
