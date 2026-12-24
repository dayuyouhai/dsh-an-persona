import { join } from 'node:path';
import { Config, resolveConfig, schemaLoaded } from './config/schema.js';
import { createDataDirBundle } from './data_dir_wiring.js';
import { staleBuild } from './core/freshness.js';
import { EventBus } from './core/event_bus.js';
import { EVENTS } from './core/events.js';
import { registerBootstrap } from './bootstrap.js';
import { createObjectiveLog } from './memory/objective.js';
import { createSubjectiveLog } from './memory/subjective.js';
import { createFactView } from './memory/fact_view.js';
import { createFactLedger } from './memory/fact_ledger.js';
import { createDayCueSearcher } from './memory/day_cue_search.js';
import { createAliasStore } from './memory/alias.js';
import { createCardRepair } from './memory/card_repair.js';
import { createCardBackfill } from './controller/card_backfill.js';
import { createCalibrationBackfill } from './memory/calibration_backfill.js';
import { createAccountRegistry } from './subplugin_accounts.js';
import { createDebugLog, writeBehavior } from './memory/debug_log.js';
import { voiceTicLine, VOICE_WINDOW } from './memory/voice.js';
import { createSettingsBundle } from './ui/host/settings_bundle.js';
import { createControlRuntime } from './wiring/control.js';
import { createModuleRegistry } from './kernel/registry.js';
import { createKernelRegistries } from './kernel/registries.js';
import { createRuntimePorts } from './ports_wiring.js';
import { createModulesSettings } from './kernel/settings.js';
import { MODULES } from './modules/manifests.js';
import { createModuleHost } from './kernel/runtime.js';
import { setPromptControl } from './llm/prompt_blocks.js';
import { createPromptControl } from './kernel/prompt/control.js';
import { createStorage } from './ui/host/storage.js';
import { createSubpluginStateStore } from './memory/db/subplugin_state.js';
import { coldSnapshot } from './memory/db/retention.js';
import { createMindService } from './controller/mind_service.js';
import { createPipelineWiring } from './controller/pipeline_wiring.js';
import { createRecallObserver } from './controller/recall_observer.js';
import { createIngress } from './controller/ingress.js';
import { createPlatformMediaIngest } from './controller/platform_media.js';
import { createChatHub } from './core/chat_hub.js';
import { createSubpluginRuntime } from './subplugin_runtime.js';
import { createTurnCommitStore } from './memory/turn_commit.js';
import { createLaneDepsFactory, createLaneRecorder } from './controller/lane_runtime.js';
import { createSummaryIndex } from './memory/summary_index.js';
import { laneOptions } from './controller/lane.js';
import { OWNER_PERSON, OWNER_SCOPE, resolveScopeByPerson } from './core/scope.js';
import { createTurnGate, DOCK_MERGE_WINDOW_MS, DOCK_TYPING_MAX_HOLD_MS } from './controller/turn_gate.js';
import { setupSearch } from './controller/vector_wiring.js';
import { startLoop, getTimer } from './controller/loop.js';
import { nextRemindAt } from './controller/remind.js';
import { setupWake } from './controller/wake.js';
import { speakQuietOf } from './controller/quiet_window.js';
import { createWakeWiring } from './wiring/wake.js';
import { createChatIdleGate } from './controller/idle.js';
import {} from './controller/life_triage_runtime.js';
import { createLearnMergeRuntime } from './controller/learn_merge_runtime.js';
import { setupLife } from './controller/life_wiring.js';
import { createWeatherService, createOfficialWeatherSource } from './controller/weather_service.js';
import { toDebugEntry } from './controller/wake_scheduler.js';
import { createKernelTick } from './controller/kernel_tick.js';
import { setupMindDebug } from './controller/mind_debug.js';
import { createMindEvolveRuntime } from './controller/mind_evolve_runtime.js';
import { buildMindStatus } from './controller/mind_status.js';
import { createModelSlot } from './llm/slot.js';
import { createBriefByScope, createDynamics, createMinimalDynamics, registerDynamicsContext } from './llm/dynamics.js';
import { createReasonerFromHost } from './llm/reasoner.js';
import { createModelControl } from './llm/model_control.js';
import { createPermissionGuard } from './behavior/guards/permission.js';
import { createRateLimitGuard } from './behavior/guards/rate_limit.js';
import { registerCommands } from './command_wiring.js';
import { retrySkippedAction } from './modules/memory/runtime.js';
import { Tracer } from './tracing/tracer.js';
import { registerPersonaPanel } from './panel.js';
import { manifest } from './manifest.js';
import { systemClock, systemTimer } from './core/clock.js';
import { requireWiringInfer } from './wiring/context.js';
import { setupEarlyModules, setupLateModules, setupMidModules } from './wiring/modules.js';
export { Config };
export const name = 'dsh-an-persona';
export const inject = ['tools', 'systemPrompt'];
const VERSION = manifest.version;
const STARTED_AT = new Date().toISOString();
export function apply(ctx, rawConfig) {
    const config = resolveConfig(rawConfig);
    const clock = systemClock;
    const timer = getTimer(ctx) ?? systemTimer;
    const notes = [];
    const note = (...messages) => {
        notes.push(...messages);
    };
    const { active: dataDir, settings: dataDirSettings } = createDataDirBundle(config.dataDir, note);
    const chatHub = createChatHub((message) => note(`chat-hub:${message}`));
    const storage = createStorage(ctx, dataDir, note, chatHub);
    const { chatLog, chatOf, records, handle, indexHandle, statements, dbBrowse, store, mindStore, fileStore, ledger, maintenance, reasoning, knowledge, diary, day, session, weather: weatherStore, liveSession, selfStats, accounts: identity } = storage;
    const bus = new EventBus({
        onError: (event, error) => {
            note(`bus:${event}:${error instanceof Error ? error.message : String(error)}`);
            if (notes.length > 20)
                notes.shift();
        },
        onEmit: (event, payload) => { if (event !== 'loopTicked')
            writeBehavior(debugLog, 'event', { name: event, detail: Object.keys(payload).join('、') }); },
    });
    const tracer = new Tracer({
        level: config.debug.traceLevel,
        ringSize: config.debug.ringSize,
    });
    const traceStateWrite = (version) => {
        const trace = tracer.begin('command');
        trace.action = { kind: 'silent' };
        trace.memory = { stateVersion: version };
        tracer.commit(trace);
    };
    const aliases = createAliasStore(records, identity);
    const accounts = createAccountRegistry(records, { identity });
    const mind = createMindService({
        mind: mindStore,
        canImagine: () => wakeSettings.current().imagine,
    });
    const settingsBundle = createSettingsBundle({ dataDir, note, ledger, config });
    const { settings, contextWindow, wakeSettings, lifeSettings, diarySettings, backupSettings, driftSettings, ticSettings, visionSettings, learnSettings, weatherSettings, rejectSettings, rejectStats, replySettings, searchRounds, retrieval } = settingsBundle;
    const host = createModuleHost(MODULES);
    const modules = createModuleRegistry({ modules: MODULES, settings: createModulesSettings(settings) });
    const { routes, panel: panelRegistry } = createKernelRegistries(modules, MODULES);
    setPromptControl(createPromptControl(settings, modules));
    const modelControl = createModelControl(ctx, settings);
    const weather = createWeatherService({ ctx, bus, settings: weatherSettings, store: weatherStore, official: createOfficialWeatherSource(), strictSource: true, onProblem: note });
    const debugLog = createDebugLog({
        dir: join(dataDir, 'logs'),
        store,
        now: () => new Date(),
        settings,
    });
    let inferPort;
    const wiring = { config, clock, storage, settings: settingsBundle, modelControl, identity, modules, debugLog, note, infer: () => requireWiringInfer(inferPort), web: () => ctx.get('web') };
    const facts = createFactView(handle?.db), factLedger = createFactLedger(handle?.db);
    const stale = staleBuild(import.meta.url);
    if (stale !== undefined)
        note(`build:stale:${stale.message}`);
    const subjective = createSubjectiveLog(records);
    let briefOf = () => '';
    const early = setupEarlyModules(host, wiring, { version: VERSION, traceStateWrite, subjective, facts, ticStore: () => ticStore, briefOf: () => briefOf });
    const { tools: { actions, registerGetStateTool }, persona: personaModule, audit: { factGuard, factLabels } } = early;
    const { chat: chatApi, api: subpluginsApi, lastChannel, outbound } = createSubpluginRuntime({
        ctx, settings, note, dataDir, state: createSubpluginStateStore(handle), db: handle, hub: chatHub, chatLog, chatOf, accounts, actions, debug: debugLog, ledger, isOwnerScope: (scope) => identity.resolve(scope) === OWNER_PERSON,
    });
    const { source: personaSource, persona, people, drift, growth, observation } = personaModule;
    const objective = createObjectiveLog(records);
    const guards = [createPermissionGuard(), createRateLimitGuard()];
    const dynamics = createDynamics({
        disposition: persona.disposition,
        subjective,
        voice: () => voiceTicLine(chatLog.page({ limit: VOICE_WINDOW }).messages),
        weather: () => weather.peek(),
        sky: () => weather.sky(),
    });
    const dynamicsMinimal = createMinimalDynamics({ disposition: persona.disposition, subjective });
    briefOf = createBriefByScope(dynamics, dynamicsMinimal);
    const constitutionFor = (scope) => personaSource.self(scope, true).text;
    const slot = createModelSlot();
    const llm = createReasonerFromHost({
        ctx,
        debug: debugLog,
        persona: personaSource,
        slot,
        platformConnected: () => config.platform.connected,
        actionsAvailable: () => actions.list().length > 0,
        resolveVisionModel: () => visionSettings.visionModel(),
        resolveSearchModel: modelControl.searchModel,
        ...modelControl.reasoner, reasoningLog: reasoning, resolveRejectSettings: () => rejectSettings.current(), onReject: (event) => rejectStats.record(event.source, event.at, event.purpose),
    });
    inferPort = llm.gateway;
    let loopVia = 'stopped';
    const loopInfo = () => ({
        running: loopVia !== 'stopped',
        via: loopVia,
        lastAt: loop.stats().lastAt,
    });
    const getStateTool = registerGetStateTool({
        ctx,
        version: VERSION,
        active: config.persona.active,
        dataDir,
        schemaLoaded,
        tracer,
        records,
        loop: loopInfo,
        profile: persona.identity,
        stateVersion: persona.version,
    });
    const registeredTools = [getStateTool.name];
    registerDynamicsContext(ctx, dynamics, note);
    const loop = startLoop(ctx, tracer, bus, {
        heartbeatMs: config.debug.heartbeatMs,
        traceHeartbeat: config.debug.traceLevel === 'full',
    });
    loopVia = loop.via;
    if (loop.via === 'fallback')
        note('timer:fallback-setInterval');
    const { lookup, guestLookup, vectors, recall, recallUsage, ownWords, lookupPack, lookupMax } = setupSearch({
        db: handle, ...(indexHandle === undefined ? {} : { indexDb: indexHandle }),
        debug: debugLog, people, ledger, ...retrieval,
        lookup: {
            chat: chatLog, events: Object.assign(() => people.log.all(OWNER_SCOPE), { repeatCounts: (ids) => people.log.repeatCounts(ids), byIds: (ids) => people.log.byIds(ids) }), subjective,
            person: people.ownerCard, mind: () => mind.all(), think: reasoning,
            files: () => fileStore.list(), knowledge: () => knowledge.list(), knowledgeGet: (id) => knowledge.get(id), records, statements,
            chatById: (id) => chatLog.byId(id),
            summary: createSummaryIndex({ records, day, session }), facts,
            onMindHit: (ids) => mind.markLooked(ids),
        },
    });
    let consumeDayBatch;
    const learnNote = (text) => {
        objective.append({ kind: 'note', text, source: 'learn' });
    };
    const traceLearn = (trace) => {
        debugLog.write({
            at: new Date().toISOString(),
            kind: 'learn',
            trigger: 'learn',
            input: trace.material,
            system: trace.system,
            sent: trace.user,
            ...(trace.model === undefined ? {} : { model: trace.model }),
            ...(trace.raw === '' ? {} : { raw: trace.raw }),
            ...(trace.reasoning === '' ? {} : { reasoning: trace.reasoning, reasoningChars: trace.reasoning.length }),
            ms: trace.ms,
        });
    };
    const mid = setupMidModules(host, wiring, {
        persona, people, growth, drift,
        ...(factGuard === undefined ? {} : { factGuard }),
        llm,
        subjective, mind,
        onBatchApplied: (_result, batch) => { consumeDayBatch?.(batch); },
        learnNote,
        traceLearn,
        syncVectors: () => { void vectors.sync(); },
        lifeState: () => lifeRuntime?.statePrompt() ?? [],
    });
    const { consolidation, tic, ticStore } = mid.memory;
    const { learn, autoLearn } = mid.knowledge;
    const cardRepair = handle === undefined ? undefined : createCardRepair({ db: handle.db });
    const cardBackfill = handle === undefined || factGuard === undefined ? undefined : createCardBackfill({
        db: handle.db, chat: { all: () => chatLog.all() }, infer: llm.gateway, factGuard, subjective,
    });
    const calibrationBackfill = handle === undefined ? undefined : createCalibrationBackfill({ db: handle, chat: { all: () => chatLog.all() } });
    const cardAudit = {
        subjective, facts,
        ...(factGuard === undefined ? {} : { factGuard }),
        ...(cardRepair === undefined ? {} : { cardRepair }),
        ...(cardBackfill === undefined ? {} : { cardBackfill }),
        chatById: (id) => chatLog.byId(id),
        ...(factLabels === undefined ? {} : { labelsFor: (key) => factLabels.labelsFor(key) }),
    };
    const dockGate = createTurnGate(async (input, hooks) => pipeline.feed({
        text: input.text, mentions: input.mentions,
        ...(input.attachments === undefined ? {} : { attachments: input.attachments }), ...(input.files === undefined ? {} : { files: input.files }),
        ...(input.deferCommit === true ? { deferCommit: true } : {}),
        trigger: 'message',
    }, hooks), { mergeWindowMs: DOCK_MERGE_WINDOW_MS, typingMaxHoldMs: DOCK_TYPING_MAX_HOLD_MS });
    let rescheduleRemind;
    let lifeRuntime;
    let lifeSearch;
    const lifeSearchPort = { searchOnce: (query) => lifeSearch?.searchOnce(query) ?? Promise.resolve({ ok: false, code: 'no-search' }) };
    const wakeWiring = createWakeWiring({
        chat: chatLog,
        persona,
        board: () => lifeRuntime?.board() ?? [],
        ...(factGuard === undefined ? {} : { factGuard }),
    });
    const turnCommits = createTurnCommitStore(people.log);
    const laneDeps = createLaneDepsFactory({
        chatLog, chatOf, objective, day, session, turnCommits,
        objectiveOf: (scope) => createObjectiveLog(records, { scope }),
        subjective, guards, persona, people, mind, tracer, bus, ledger,
        actions: () => actions.list(),
        runAction: (actionName, args, context) => actions.run(actionName, args, context),
        reasoner: llm.reasoner, reasonerName: () => llm.reasoner.implementation,
        brief: dynamics, briefOf, constitutionOf: constitutionFor, selfStats,
        lifeToday: () => lifeRuntime?.todayPrompt() ?? [],
        life: () => lifeRuntime, search: lifeSearchPort,
        active: () => config.persona.active, lookupCeil: () => searchRounds.current().maxRounds, reply: replySettings,
        ...(wakeWiring.factGate === undefined ? {} : { factGate: wakeWiring.factGate }),
        mark: (title, basedOn) => consolidation.mark(title, basedOn),
        historyLimit: () => contextWindow.current().historyLimit,
        rescheduleRemind: () => rescheduleRemind?.(),
        ownerLookup: async (request) => lookup(await vectors.vectorize(request)),
        ownerLookupPack: lookupPack, lookupMax, guestLookup: (request) => guestLookup(request),
        pickup: { files: fileStore, llm, vision: visionSettings }, autoRecall: recall, onOwnerRecall: createRecallObserver({ ...(handle === undefined ? {} : { handle }), chat: chatLog }), recallUsage, ownWords: (text) => ownWords(text, OWNER_PERSON), learn,
        claimIdentity: (claim) => {
            if (!config.platform.connected)
                return;
            aliases.claim(claim, 0.8, people.ownerCard().who);
        },
    });
    const pipeline = createPipelineWiring(laneDeps(OWNER_SCOPE));
    const learnMerge = createLearnMergeRuntime({
        knowledge,
        ledger,
        index: () => vectors.index('learn'),
        now: () => clock.now(),
        trace: (line) => { debugLog.write({ at: new Date().toISOString(), kind: 'wake', trigger: 'learn_merge', name: line.slice(0, 160) }); },
    });
    const mindEvolve = createMindEvolveRuntime({ mind, ledger, infer: wiring.infer, debugLog, now: () => clock.now() });
    const life = setupLife({ handle, ledger, lifeSettings, persona, pipeline, chat: chatLog, people, weather: { current: () => weatherSettings.current(), status: () => weather.status() }, learn, onTrace: (line) => { debugLog.write({ at: new Date().toISOString(), kind: 'wake', trigger: 'life', name: line.slice(0, 160) }); } });
    const lifeStore = life.store;
    lifeRuntime = life.runtime;
    lifeSearch = life.search;
    const beforeDailyWrite = async () => { await consolidation.maybeRun({ flush: true }); };
    const late = setupLateModules(host, wiring, {
        persona, people, life: () => lifeStore, mind, weather, beforeWrite: beforeDailyWrite,
        observations: () => drift.observing().map((item) => ({ text: item.text })),
        adopt: (text) => drift.keep(text, 'self'),
        ...(records === undefined ? {} : { searchDayDates: createDayCueSearcher({ lookup, vectorize: (request) => vectors.vectorize(request), records, store: day }) }),
    });
    const { daySummary, diary: dailyDiary } = late.diary;
    consumeDayBatch = (batch) => {
        if (!modules.enabled('diary'))
            return;
        const events = people.log.all(batch.scope).filter((event) => event.source === 'turn' && event.at >= batch.from && event.at <= batch.to);
        daySummary.appendBatch(events, batch);
    };
    const idle = createChatIdleGate(chatLog, wakeSettings);
    const wake = setupWake({
        now: () => clock.now(),
        active: () => config.persona.active,
        settings: () => wakeSettings.current(),
        lastWakeAt: () => wakeSettings.lastWakeAt(), markWake: (at) => wakeSettings.markWake(at),
        lastTalkAt: () => chatLog.recent(1)[0]?.at,
        ownTimeEnabled: () => lifeSettings.current().enabled,
        speakQuiet: () => speakQuietOf(lifeSettings.current(), wakeSettings.current()),
        life: lifeRuntime,
        imagineSeeds: (offset) => mind.imagineSeeds(offset),
        momentFacts: wakeWiring.momentFacts,
        mood: wakeWiring.mood,
        board: wakeWiring.board,
        todos: () => people.todos(),
        events: () => people.all(),
        mindEntries: () => mind.all(),
        learnEntries: () => knowledge.list(),
        ledger,
        feed: (input) => pipeline.feed(input),
        append: (role, text, why, src, source, unsent) => chatLog.append(role, text, why, undefined, src, source, undefined, unsent)?.id, deliver: outbound.deliver,
        dueReminders: () => people.dueReminders(), markReminded: (ids) => people.markRemindedByIds(ids),
        onTrace: (entry) => { const row = toDebugEntry(entry); if (row !== undefined)
            debugLog.write(row); },
    });
    rescheduleRemind = () => { void schedule.poke(); };
    const kernelTick = createKernelTick({
        wake: () => wake.tick(),
        now: () => clock.now(),
    });
    const offTick = bus.on(EVENTS.loopTicked, (payload) => kernelTick.onTick(payload));
    ctx.effect?.(() => offTick, `${name}: kernel-tick`);
    const mindDebug = setupMindDebug({ mind, pipeline, chat: chatLog, outbound });
    let commandsState = { registered: false, name: 'persona' };
    const ports = createRuntimePorts({
        wake: { poke: (signal) => wake.poke(signal), nextRemindAt: () => nextRemindAt(people.nextDueReminder()?.fireAt, clock.now()) },
        diary: dailyDiary,
        day: { due: () => daySummary.due(), write: (date) => daySummary.write(date), cuesTick: () => daySummary.cuesTick(), cuesStatus: () => daySummary.cuesStatus(), cuesRun: (stop) => daySummary.cuesRun(stop) },
        consolidation: { sweep: async () => { await consolidation.sweep(); } },
        liveSession: { closeDue: () => liveSession.closeDue() },
        idle,
        ...(autoLearn === undefined ? {} : { autoLearn }),
        learnMerge, mindEvolve,
        ...(factGuard === undefined ? {} : { factGuard }),
        ...(cardRepair === undefined ? {} : { cardRepair }),
        ...(cardBackfill === undefined ? {} : { cardBackfill }),
        ...(calibrationBackfill === undefined ? {} : { calibrationBackfill }),
    });
    const labelOfModel = (lock) => lock === undefined ? '跟随宿主' : `${lock.provider}/${lock.model}`;
    const { control, schedule, backup } = createControlRuntime({
        clock, timer, settings, modules, panel: panelRegistry, infer: llm.gateway,
        ports, host,
        models: () => ({
            chat: labelOfModel(modelControl.reasoner.resolveModelOverride()),
            brain: labelOfModel(modelControl.reasoner.resolveBrainModelOverride()),
            search: modelControl.searchModelMode() !== 'custom' ? '跟随宿主' : modelControl.searchModel() === undefined ? '指定不完整' : labelOfModel(modelControl.searchModel()),
            vision: labelOfModel(visionSettings.visionModel()),
        }),
        debug: (entry) => debugLog.write(entry),
        diary: dailyDiary,
        maintenance: { due: () => maintenance.due(), run: () => { maintenance.run(); }, compact: () => { maintenance.compact(); } },
        vectors: { pending: () => vectors.chunkPending(), drain: (limit) => vectors.drainChunk(limit) },
        dataDir, backupSettings, db: records, jobDb: handle,
    });
    host.start({ clock, ports });
    ports.freeze();
    schedule.start();
    ctx.effect?.(() => () => { schedule.stop(); host.stop(); void vectors.dispose(); }, `${name}: runtime`);
    const panel = registerPersonaPanel(ctx, {
        version: VERSION, startedAt: STARTED_AT,
        config, dataDir, store, tracer,
        routes, panel: panelRegistry, moduleEnabled: (id) => modules.enabled(id),
        chat: chatLog, files: fileStore, debug: debugLog, lastChannel, db: handle,
        control,
        persona, people, facts, factLedger, aliases, accounts, mind, growth, objective, reasoning, subjective, mindStatus: () => buildMindStatus({ evolve: mindEvolve.status(), entries: mind.all(), now: clock.now() }),
        cardAudit, ...(calibrationBackfill === undefined ? {} : { calibrationBackfill }),
        context: contextWindow, loop: loopInfo,
        wake: () => wake.stats(),
        consolidation: () => ({ lastAt: consolidation.lastAt(), pendingMarks: consolidation.pendingMarks(), problems: consolidation.problems() }), consolidationRetry: retrySkippedAction(consolidation),
        wakeSettings, lifeSettings, life: lifeRuntime, diary, diarySettings, day, session, liveSession, dayCues: { status: () => daySummary.cuesStatus(), run: (stop) => daySummary.cuesRun(stop) },
        weatherSettings, weather, rejectSettings, rejectStats, replySettings,
        searchRounds, settingsStore: settings, dataDirSettings, visionSettings, ...modelControl.panel, driftSettings, ticSettings, ...(factLabels === undefined ? {} : { factLabels }), ...(factGuard === undefined ? {} : { factGuard }),
        observation, tic,
        learnAuto: { current: () => learnSettings.current(), save: (patch) => { const saved = learnSettings.save(patch); if (saved.ok)
                autoLearn?.seedKeywords(); return saved; }, status: () => autoLearn?.status() ?? {} },
        search: vectors,
        backup: {
            view: () => backup.view(),
            save: (patch) => backup.save(patch),
            create: () => backup.create(),
            restore: (id, scope) => backup.restore(id, scope === 'memory' || scope === 'settings' ? scope : 'all'),
            verify: (id) => backup.verify(id),
            remove: (id) => backup.remove(id),
        },
        pipeline,
        dockGate,
        mindDebug,
        reasoner: llm.reasoner.implementation, supportsVision: llm.supportsVision, admitImages: llm.admitImages, describeImage: llm.describeImage,
        capabilities: llm.capabilities.forModel,
        consolidate: () => consolidation.maybeRun({ scope: OWNER_SCOPE }),
        tools: registeredTools,
        commands: () => commandsState,
        buildStale: stale?.message,
        notes,
        dbCold: () => coldSnapshot(records, vectors.status().indexes.reduce((sum, index) => sum + index.count, 0)), dbBrowse,
        dbMaintenance: () => ({ due: maintenance.due(), ...(maintenance.last() === undefined ? {} : { last: maintenance.last() }), refresh: () => maintenance.refresh() }),
        ingress: () => ({ provided: true, lanes: ingress.lanes() }),
        subplugins: subpluginsApi,
    });
    setImmediate(() => { records?.drainPending(); });
    commandsState = registerCommands({
        ctx, version: VERSION, note, config, pipeline, consolidation, lookup, persona,
        objective, subjective, tracer, drift,
    });
    const ingress = createIngress({
        laneDeps, note, record: createLaneRecorder({ chatLog, chatOf }), markActive: lastChannel.mark,
        resolveScope: (scope) => resolveScopeByPerson(scope, identity.resolve),
        laneOptions: (scope) => laneOptions(scope, () => subpluginsApi.mergeSeconds() * 1000),
        ingestMedia: createPlatformMediaIngest({ files: fileStore, admitImages: llm.admitImages, note }),
    });
    registerBootstrap({
        ctx, tracer, bus,
        version: VERSION, startedAt: STARTED_AT, config, dataDir, schemaLoaded,
        notes,
        pipelineState: () => pipeline.state(),
        doctor: () => panel.doctor(),
        ingress,
        chat: chatApi,
        actions,
    });
    panel.flushNotes();
}
