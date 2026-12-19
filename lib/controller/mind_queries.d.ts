import type { MemoryHit } from '../memory/lookup_hit.js';
import type { Impression } from '../memory/people_belief.js';
import type { TodoDraft } from '../memory/todo_drafts.js';
import type { DraftView, TodoView } from '../memory/people_todo_view.js';
import type { ReasoningLog } from '../memory/reasoning.js';
import type { DailyDiaryEntry, DailyDiaryStore } from '../memory/daily_diary.js';
import type { DaySectionRow, DaySummaryStore } from '../memory/day_summary.js';
import type { SessionSummaryEntry, SessionSummaryStore } from '../memory/session_summary.js';
import type { LiveSession, LiveSessionStore } from '../memory/live_session.js';
import type { MindService } from './mind_service.js';
import type { MindStatus } from './mind_status.js';
export declare const MEMORY_CHAT_PAGE = 20;
export declare function memorySnapshot(deps: {
    objective: {
        count(): number;
        readRecent(limit: number): Array<{
            id: string;
            at: string;
            kind: string;
            text: string;
            source: string;
        }>;
        readPage(offset: number, limit: number): Array<{
            id: string;
            at: string;
            kind: string;
            text: string;
            source: string;
            meta?: Record<string, string | number | boolean>;
        }>;
    };
    reasoning?: ReasoningLog;
    subjective: {
        keyCount(): number;
        current(): Record<string, {
            key: string;
            value: string;
            at: string;
        }>;
    };
    mind: MindService;
    mindStatus?: () => MindStatus;
    people: {
        ownerCard(): {
            impressions: Impression[];
        };
    };
    drafts?: () => TodoDraft[];
    aliases?: {
        all(): Array<{
            who: string;
            canonical: string;
            why: string;
        }>;
    };
    diary?: DailyDiaryStore;
    day?: DaySummaryStore;
    session?: SessionSummaryStore;
    liveSession?: LiveSessionStore;
}, chatPage?: number, diaryPage?: number, sessionPage?: number, dayPage?: number): {
    objective: number;
    subjective: number;
    recent: Array<{
        id: string;
        at: string;
        kind: string;
        text: string;
        source: string;
        meta?: Record<string, string | number | boolean>;
        think?: string;
    }>;
    recentPage: number;
    recentTotal: number;
    recentLimit: number;
    subjectiveCurrent: Array<{
        key: string;
        value: string;
        at: string;
    }>;
    mind: Array<{
        id: string;
        kind: string;
        text: string;
        heat: 'hot' | 'warm' | 'cold';
        hits: number;
        lastAt: string;
        firstAt: string;
        why: string;
        supersededBy?: string;
        settled?: boolean;
    }>;
    mindStatus?: MindStatus;
    todos: TodoView[];
    drafts: DraftView[];
    aliases: Array<{
        who: string;
        canonical: string;
        why: string;
    }>;
    diary: DailyDiaryEntry[];
    diaryDraft: DailyDiaryEntry | null;
    diaryPage: number;
    diaryTotal: number;
    diaryLimit: number;
    daySections: DaySectionRow[];
    dayPage: number;
    dayTotal: number;
    dayLimit: number;
    sessions: SessionSummaryEntry[];
    sessionPage: number;
    sessionTotal: number;
    sessionLimit: number;
    live: LiveSession | null;
};
export interface MindRecallDeps {
    lookup: (request: {
        scope: 'chat' | 'events' | 'mind';
        query: string;
        limit?: number;
    }) => MemoryHit[];
}
export declare function createMindRecall(deps: MindRecallDeps): (entry: {
    text: string;
    why: string;
}) => string[];
