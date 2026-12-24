import { schemaLoaded } from './config/schema.js';
import { createCalibrationApi } from './ui/host/calibration.js';
import { flushBootNotes } from './memory/debug_log.js';
import { createUpdateService } from './controller/update_service.js';
import { memorySnapshot } from './controller/mind_queries.js';
import { keepMindAsGrowth } from './controller/mind_keep.js';
import { registerPersonaApi } from './ui/host/api.js';
import { runDoctor } from './ui/host/doctor.js';
export function registerPersonaPanel(ctx, wiring) {
    let apiState = { registered: false, reason: 'pending' };
    const update = createUpdateService({ local: wiring.version, dataDir: wiring.dataDir });
    const deps = {
        version: wiring.version,
        startedAt: wiring.startedAt,
        config: wiring.config,
        dataDir: wiring.dataDir,
        schemaLoaded,
        tracer: wiring.tracer,
        store: wiring.store,
        ...(wiring.routes === undefined && wiring.panel === undefined && wiring.moduleEnabled === undefined ? {} : { routes: wiring.routes, panel: wiring.panel, moduleEnabled: wiring.moduleEnabled }),
        persona: wiring.persona,
        people: wiring.people, ...(wiring.facts === undefined && wiring.factLedger === undefined ? {} : { facts: wiring.facts, factLedger: wiring.factLedger }),
        aliases: wiring.aliases, accounts: wiring.accounts,
        objective: wiring.objective,
        subjective: wiring.subjective, reasoning: wiring.reasoning,
        chat: wiring.chat, lastChannel: wiring.lastChannel, files: wiring.files, describeImage: wiring.describeImage, learn: wiring.pipeline.learn,
        debug: wiring.debug, context: wiring.context, searchRounds: wiring.searchRounds, driftSettings: wiring.driftSettings, observation: wiring.observation,
        ...(wiring.ticSettings === undefined ? {} : { ticSettings: wiring.ticSettings, ...(wiring.tic === undefined ? {} : { tic: wiring.tic }) }),
        ...(wiring.life === undefined ? {} : { life: wiring.life }), wakeSettings: wiring.wakeSettings, lifeSettings: wiring.lifeSettings, search: wiring.search, backup: wiring.backup, learnAuto: wiring.learnAuto,
        diarySettings: wiring.diarySettings, weatherSettings: wiring.weatherSettings, ...(wiring.weather === undefined ? {} : { weather: wiring.weather }), ...(wiring.day === undefined ? {} : { day: wiring.day }), rejectSettings: wiring.rejectSettings, rejectStats: wiring.rejectStats, replySettings: wiring.replySettings, ...(wiring.mindStatus === undefined ? {} : { mindStatus: wiring.mindStatus }),
        visionSettings: wiring.visionSettings, modelSettings: wiring.modelSettings, modelCatalog: wiring.modelCatalog, capabilities: wiring.capabilities, settingsStore: wiring.settingsStore, dataDirSettings: wiring.dataDirSettings, update, ...(wiring.control === undefined ? {} : { control: wiring.control }), ...(wiring.factGuard === undefined ? {} : { factGuard: wiring.factGuard }), ...(wiring.factLabels === undefined ? {} : { factLabels: wiring.factLabels }), ...(wiring.dayCues === undefined ? {} : { dayCues: wiring.dayCues }), ...(wiring.modelAssets === undefined ? {} : { modelAssets: wiring.modelAssets }), ...(wiring.db === undefined ? {} : { calibration: createCalibrationApi({ db: wiring.db, settings: wiring.settingsStore, ...(wiring.calibrationBackfill === undefined ? {} : { backfill: wiring.calibrationBackfill }) }) }), ...(wiring.cardAudit === undefined ? {} : { cardAudit: wiring.cardAudit }),
        loop: wiring.loop,
        wake: wiring.wake, consolidation: wiring.consolidation, ...(wiring.consolidationRetry === undefined ? {} : { consolidationRetry: wiring.consolidationRetry }),
        pipeline: () => ({
            state: wiring.pipeline.state(),
            recentSpeaks: wiring.pipeline.recentSpeaks().length,
            lastTraceId: wiring.tracer.snapshot(1)[0]?.id ?? null,
        }),
        mindDebug: wiring.mindDebug,
        settleMind: (texts) => wiring.mind.settle(texts),
        promoteMind: (text) => wiring.mind.promote(text),
        keepMind: (text) => keepMindAsGrowth(text, { mind: wiring.mind, growth: wiring.growth }),
        memory: (chatPage = 0, diaryPage = 0, sessionPage = 0, dayPage = 0) => memorySnapshot({
            aliases: wiring.aliases, objective: wiring.objective, reasoning: wiring.reasoning,
            subjective: wiring.subjective, mind: wiring.mind, people: wiring.people, drafts: () => wiring.people.drafts(),
            diary: wiring.diary, ...(wiring.day === undefined ? {} : { day: wiring.day }), ...(wiring.session === undefined ? {} : { session: wiring.session }), ...(wiring.liveSession === undefined ? {} : { liveSession: wiring.liveSession }), ...(wiring.mindStatus === undefined ? {} : { mindStatus: wiring.mindStatus }),
        }, chatPage, diaryPage, sessionPage, dayPage),
        feed: async ({ text, mentions, attachments, files, record, deferCommit }, hooks) => {
            const turn = await wiring.dockGate.feed({ text, mentions, ...(attachments === undefined ? {} : { attachments }), ...(files === undefined ? {} : { files }), ...(record === undefined ? {} : { record }), ...(deferCommit === true ? { deferCommit: true } : {}) }, hooks);
            const result = turn;
            await wiring.consolidate();
            return {
                traceId: result.traceId,
                gatingRule: result.gatingRule,
                fsm: result.fsm,
                planKind: result.plan.kind,
                segments: result.plan.segments,
                reason: result.plan.reason,
                ...(result.why === undefined ? {} : { why: result.why }),
                ...(result.failure === true ? { failure: true } : {}),
                ...(turn.skipped === true ? { skipped: true } : {}),
                ...(result.commitTurn === undefined ? {} : { commitTurn: result.commitTurn }),
            };
        },
        setTyping: (typing) => wiring.dockGate.setTyping(typing),
        reasoner: wiring.reasoner, supportsVision: wiring.supportsVision, admitImages: wiring.admitImages,
        buildStale: wiring.buildStale,
        tools: wiring.tools, commands: wiring.commands, api: () => apiState,
        dbCold: wiring.dbCold, dbBrowse: wiring.dbBrowse, dbMaintenance: wiring.dbMaintenance, notes: wiring.notes,
        ingress: wiring.ingress, subplugins: wiring.subplugins
    };
    const writeBootTrace = (message) => {
        try {
            const record = wiring.tracer.begin('timer');
            record.error = { where: 'index/apply', message };
            wiring.tracer.commit(record);
        }
        catch {
        }
    };
    const reportBootProblem = (message) => {
        wiring.notes.push(message);
        writeBootTrace(message);
    };
    const handle = registerPersonaApi(ctx, deps);
    apiState = handle.reason === undefined
        ? { registered: handle.registered }
        : { registered: handle.registered, reason: handle.reason };
    if (!handle.registered) {
        if (handle.reason === 'webServer-unavailable') {
            try {
                if (typeof ctx.inject === 'function') {
                    ctx.inject(['webServer'], (innerCtx) => {
                        const retry = registerPersonaApi(innerCtx, deps);
                        if (retry.registered) {
                            apiState = { registered: true };
                            return;
                        }
                        reportBootProblem(`api:retry-failed:${retry.reason ?? 'unregistered'}`);
                    });
                }
            }
            catch (error) {
                reportBootProblem(`api:inject-failed:${error instanceof Error ? error.message : String(error)}`);
            }
        }
        else {
            wiring.notes.push(`api:${handle.reason ?? 'unregistered'}`);
        }
    }
    return {
        deps,
        handle,
        doctor: () => runDoctor(deps),
        flushNotes: () => flushBootNotes({ trace: writeBootTrace, log: wiring.debug }, wiring.notes),
    };
}
