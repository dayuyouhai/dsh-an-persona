import { createLearnRuntime } from '../../controller/learn_runtime.js';
import { createLearnDigestRuntime } from '../../controller/learn_digest.js';
import { createRoutedSearchPort } from '../../controller/learn_search.js';
import { loadTopicBoard } from './learn_topics.js';
import { ensureKeywordTopic } from './learn_topic_seed.js';
import { createAutoLearnScheduler, } from './auto_learn.js';
import { createLegacyTeaMigrator } from './topic_migrate.js';
import { dayDigestLines } from '../../memory/day_summary.js';
export function setupKnowledgeModule(deps) {
    const recentLearnLines = () => deps.knowledge.list(5).map((entry) => entry.title);
    const planContext = () => ({
        ...(deps.sessionSummary === undefined ? {} : { summary: deps.sessionSummary.get()?.text }),
        days: deps.day === undefined ? [] : dayDigestLines(deps.day, Date.now(), 2),
        recentLearn: recentLearnLines(),
    });
    const search = deps.search ?? createRoutedSearchPort({
        infer: deps.infer,
        ...(deps.trace === undefined ? {} : { trace: deps.trace }),
    });
    const learn = createLearnRuntime({
        knowledge: deps.knowledge,
        files: deps.files,
        infer: deps.infer,
        ...(deps.sessionSummary === undefined ? {} : { summary: () => deps.sessionSummary?.get()?.text }),
        ...(deps.day === undefined ? {} : { days: () => dayDigestLines(deps.day, Date.now(), 2) }),
        recentLearn: recentLearnLines,
        search,
        ...(deps.hasSearchModel === undefined ? {} : { hasSearchModel: deps.hasSearchModel }),
        ...(deps.ticQueue === undefined ? {} : { ticQueue: deps.ticQueue }),
        ledger: deps.ledger,
        note: deps.note,
        ...(deps.trace === undefined ? {} : { trace: deps.trace }),
        ...(deps.syncVectors === undefined ? {} : { syncVectors: deps.syncVectors }),
        topicBoard: () => loadTopicBoard(deps.ledger).topics.map((topic) => ({ label: topic.label, status: topic.status, createdAt: topic.createdAt })),
        topicSeed: (keyword) => ensureKeywordTopic(deps.ledger, keyword, Date.now()),
        ...(deps.lifeState === undefined ? {} : { lifeState: deps.lifeState }),
    });
    let autoLearn;
    if (deps.autoLearn !== undefined) {
        const digest = createLearnDigestRuntime({
            knowledge: deps.knowledge,
            infer: deps.infer,
            note: deps.note,
            ...(deps.syncVectors === undefined ? {} : { syncVectors: deps.syncVectors }),
        });
        const migrator = createLegacyTeaMigrator({
            knowledge: deps.knowledge,
            digest,
            ledger: deps.ledger,
            note: deps.note,
        });
        autoLearn = createAutoLearnScheduler({
            active: deps.autoLearn.active,
            settings: deps.autoLearn.settings,
            learn,
            infer: deps.infer,
            recentTitles: () => deps.knowledge.list(8).map((entry) => entry.title),
            ledger: deps.ledger,
            note: deps.note,
            context: planContext,
            digest,
            knowledge: deps.knowledge,
            migrateLegacy: () => migrator.run(),
            ...(deps.hasSearchModel === undefined ? {} : { hasSearchModel: deps.hasSearchModel }),
            ...(deps.threads === undefined ? {} : { threads: deps.threads }),
            ...(deps.onEvidence === undefined ? {} : { onEvidence: deps.onEvidence }),
            ...(deps.onCounter === undefined ? {} : { onCounter: deps.onCounter }),
        });
    }
    return {
        learn,
        ...(autoLearn === undefined ? {} : { autoLearn }),
        search,
    };
}
