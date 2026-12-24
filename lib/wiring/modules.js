import { applyOfficialWebSearch } from '../core/web_search_provider.js';
import { createOfficialSearchPort, createRoutedSearchPort } from '../controller/learn_search.js';
import { createBridgeSearchSource } from '../controller/learn_search_source.js';
import { setupAuditModule } from '../modules/audit/runtime.js';
import { setupDiaryModule } from '../modules/diary/runtime.js';
import { setupKnowledgeModule } from '../modules/knowledge/runtime.js';
import { setupMemoryRuntime } from '../modules/memory/runtime.js';
import { migratePackageModels } from '../memory/model_migrate.js';
import { setupPersonaModule } from '../modules/persona/runtime.js';
import { setupOpsModule } from '../modules/ops/runtime.js';
import { setupToolsModule } from '../modules/tools/runtime.js';
import { wireAudit } from './audit.js';
import { wireDiary } from './diary.js';
import { wireKnowledge } from './knowledge.js';
import { wireMemory } from './memory.js';
import { wirePersona } from './persona.js';
import { wireTools } from './tools.js';
export function setupEarlyModules(host, wiring, deps) {
    migratePackageModels();
    const tools = host.setup('tools', () => setupToolsModule(wireTools(wiring)));
    const persona = host.setup('persona', () => setupPersonaModule(wirePersona(wiring, {
        version: deps.version,
        traceStateWrite: deps.traceStateWrite,
        subjective: deps.subjective,
        facts: deps.facts,
        ticStore: deps.ticStore,
        briefOf: (scope, inner) => deps.briefOf()(scope, inner),
    })));
    const audit = host.setup('audit', () => setupAuditModule(wireAudit(wiring)));
    return { tools, persona, audit };
}
export function setupMidModules(host, wiring, deps) {
    applyOfficialWebSearch(wiring.web(), wiring.modelControl.officialSearchEnabled());
    const officialSearch = createOfficialSearchPort({
        web: wiring.web,
        trace: deps.traceLearn,
    });
    const bridgeSearch = createBridgeSearchSource({
        target: () => wiring.modelControl.searchTarget(),
        sources: () => wiring.modelControl.modelSettings.current().searchSources ?? [],
        trace: deps.traceLearn,
    });
    const search = createRoutedSearchPort({
        infer: deps.llm.gateway,
        trace: deps.traceLearn,
        official: officialSearch,
        useOfficial: () => wiring.modelControl.officialSearchEnabled(),
        bridge: () => (bridgeSearch.configured() ? bridgeSearch.port : undefined),
    });
    const memory = host.setup('memory', () => setupMemoryRuntime(wireMemory(wiring, {
        persona: deps.persona,
        people: deps.people,
        growth: deps.growth,
        drift: deps.drift,
        ...(deps.factGuard === undefined ? {} : { factGuard: deps.factGuard }),
        ...(deps.subjective === undefined ? {} : { subjective: deps.subjective }),
        llm: deps.llm,
        onBatchApplied: deps.onBatchApplied,
        learnNote: deps.learnNote,
        search,
    })));
    const knowledge = host.setup('knowledge', () => setupKnowledgeModule(wireKnowledge(wiring, {
        ...(memory.tic === undefined ? {} : { tic: memory.tic }),
        traceLearn: deps.traceLearn,
        syncVectors: deps.syncVectors,
        search,
        ...(deps.lifeState === undefined ? {} : { lifeState: deps.lifeState }),
        ...(deps.mind === undefined
            ? {}
            : {
                threads: () => deps.mind?.threadQuestions() ?? [],
                onEvidence: (input) => {
                    deps.mind?.rememberEvidence({
                        headId: input.headId,
                        text: input.title,
                        why: `读「${input.title}」，把「${input.question}」弄清楚了`,
                        knowledgeId: input.knowledgeId,
                    });
                },
                onCounter: (input) => {
                    deps.mind?.attachCounter(input.headId, input.counter);
                },
            }),
    })));
    return { memory, knowledge };
}
export function setupLateModules(host, wiring, deps) {
    const diary = host.setup('diary', () => setupDiaryModule(wireDiary(wiring, {
        life: deps.life,
        mind: deps.mind,
        people: deps.people,
        weather: deps.weather,
        beforeWrite: deps.beforeWrite,
        name: () => deps.persona.profile().name,
        ...(deps.observations === undefined ? {} : { observations: deps.observations }),
        ...(deps.adopt === undefined ? {} : { adopt: deps.adopt }),
        ...(deps.searchDayDates === undefined ? {} : { searchDayDates: deps.searchDayDates }),
    })));
    return { diary };
}
export function setupControlModules(host, deps) {
    const ops = host.setup('ops', () => setupOpsModule(deps.ops));
    return { ops };
}
