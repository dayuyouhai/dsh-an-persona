import type { DailyDiaryStore } from './daily_diary.js';
import type { KnowledgeStore } from './knowledge.js';
import type { MindStore } from './mind_store.js';
export interface SelfStats {
    knowledgeTotal: number;
    knowledgeToday: number;
    diaryTotal: number;
    thoughtTotal: number;
    imagineTotal: number;
}
export interface SelfStatsDeps {
    knowledge: KnowledgeStore;
    diary: DailyDiaryStore;
    mind: Pick<MindStore, 'all'>;
    now?: () => number;
}
export declare function createSelfStats(deps: SelfStatsDeps): () => SelfStats;
