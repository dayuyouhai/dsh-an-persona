import type { DailyDiaryStore } from '../../memory/daily_diary.js';
import type { DaySummaryStore } from '../../memory/day_summary.js';
import type { EventLog } from '../../memory/events.js';
import type { KnowledgeStore } from '../../memory/knowledge.js';
import type { MindService } from '../../controller/mind_service.js';
import type { DiaryChatEntry } from './daily_diary_prompt.js';
import type { DayMaterialContext } from './day_material.js';
import type { InferPort } from '../../llm/gateway.js';
export type DailyDiaryMode = 'draft' | 'final';
export interface DailyDiaryPending {
    date: string;
    status: 'draft' | 'missing';
}
export interface DailyDiaryStatus {
    enabled: boolean;
    backfillDays: number;
    pending: DailyDiaryPending[];
    recent: Array<{
        date: string;
        status: DailyDiaryMode;
        title: string;
        at: string;
        keys: string[];
    }>;
}
export interface DailyDiaryWiringDeps {
    infer: InferPort;
    mind: Pick<MindService, 'all'>;
    events: Pick<EventLog, 'readRecent'>;
    knowledge: Pick<KnowledgeStore, 'list'>;
    chat: {
        recent(limit: number): DiaryChatEntry[];
    };
    store: DailyDiaryStore;
    days?: Pick<DaySummaryStore, 'get'>;
    settings: {
        current(): {
            enabled: boolean;
        };
    };
    beforeWrite?: () => Promise<void>;
    weather?: (date: string) => string | undefined;
    context?: (from: string, to: string) => DayMaterialContext;
    name?: () => string;
    observations?: () => Array<{
        text: string;
    }>;
    adopt?: (text: string) => {
        ok: boolean;
        error?: string;
    };
    now?: () => number;
    onProblem?: (message: string) => void;
}
export interface DailyDiaryWiring {
    due(): string | undefined;
    write(date: string, options?: {
        mode?: DailyDiaryMode;
    }): Promise<void>;
    finalize(date: string): Promise<void>;
    status(): DailyDiaryStatus;
}
export declare function setupDailyDiary(deps: DailyDiaryWiringDeps): DailyDiaryWiring;
