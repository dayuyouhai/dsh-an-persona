import type { EventRecord } from '../../memory/events.js';
import type { DaySummaryEntry } from '../../memory/day_summary.js';
import type { KnowledgeEntry } from '../../core/learn.js';
import type { MindEntry } from '../../memory/mind.js';
export interface DiaryChatEntry {
    id?: string;
    at: string;
    role: string;
    text: string;
}
export declare const DIARY_EVENT_LIMIT = 14;
export declare const DIARY_CHAT_WITH_DAY = 8;
export declare const DIARY_CHAT_WITHOUT_DAY = 18;
export interface DiaryMaterial {
    date: string;
    today: string;
    mind: MindEntry[];
    events: EventRecord[];
    learn: KnowledgeEntry[];
    chat: DiaryChatEntry[];
    day?: DaySummaryEntry;
    weather?: string;
    session?: string;
    newPeople?: string[];
    moments?: string[];
    life?: string[];
    island?: string[];
    observations?: Array<{
        text: string;
    }>;
}
export declare function buildDailyDiaryPrompt(material: DiaryMaterial, name?: string, mode?: 'draft' | 'final'): {
    system: string;
    material: string;
    prompt: string;
    user: string;
};
