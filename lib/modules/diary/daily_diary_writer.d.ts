import type { InferPort } from '../../llm/gateway.js';
import type { DailyDiaryEntry, DailyDiaryStore } from '../../memory/daily_diary.js';
import type { DaySummaryStore } from '../../memory/day_summary.js';
import type { EventLog } from '../../memory/events.js';
import type { KnowledgeStore } from '../../memory/knowledge.js';
import type { MindService } from '../../controller/mind_service.js';
import { type DiaryChatEntry } from './daily_diary_prompt.js';
import { type DayMaterialContext } from './day_material.js';
export interface DiaryWriterDeps {
    infer: InferPort;
    mind: Pick<MindService, 'all'>;
    events: Pick<EventLog, 'readRecent'>;
    knowledge: Pick<KnowledgeStore, 'list'>;
    chat: {
        recent(limit: number): DiaryChatEntry[];
    };
    store: DailyDiaryStore;
    days?: Pick<DaySummaryStore, 'get'>;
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
    now?: () => Date;
    onProblem?: (message: string) => void;
    onTrace?: (trace: DiaryTrace) => void;
}
export interface DiaryTrace {
    date: string;
    system: string;
    user: string;
    raw: string;
    ms: number;
}
export type DiaryWriteResult = {
    kind: 'keep';
    entry: DailyDiaryEntry;
    raw: string;
} | {
    kind: 'error';
    code: string;
    message: string;
    raw?: string;
};
export interface DiaryWriter {
    write(date: string, options?: {
        mode?: 'draft' | 'final';
    }): Promise<DiaryWriteResult>;
}
export declare function createDiaryWriter(deps: DiaryWriterDeps): DiaryWriter;
