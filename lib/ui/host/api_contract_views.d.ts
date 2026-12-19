import type { DraftView, TodoView } from '../../memory/people_todo_view.js';
import type { DailyDiaryEntry } from '../../memory/daily_diary.js';
import type { DaySectionRow } from '../../memory/day_summary.js';
import type { SessionSummaryEntry } from '../../memory/session_summary.js';
import type { LiveSession } from '../../memory/live_session.js';
export type DoctorLevel = 'ok' | 'warn' | 'bad';
export interface DoctorCheck {
    name: string;
    label: string;
    level: DoctorLevel;
    ok: boolean;
    detail: string;
}
export interface WakeStatsView {
    checks: number;
    runs: number;
    failures: number;
    consecutiveFailures: number;
    lastCheckAt: string | null;
    lastRunAt: string | null;
    lastSkip: string | null;
}
export interface ConsolidationView {
    lastAt: string;
    pendingMarks: number;
    problems: string[];
}
export interface FeedSummary {
    traceId?: string;
    gatingRule: string;
    fsm: string;
    planKind: string;
    segments: string[];
    reason?: string;
    why?: string;
    skipped?: boolean;
    failure?: boolean;
    commitTurn?: (chatIds?: string[]) => void;
}
export interface MindEvolveStatusView {
    state: 'idle' | 'blocked' | 'stalled';
    blocked?: 'no-model' | 'ledger-broken';
    lastAt?: string;
    lastMove?: string;
    lastError?: string;
    ripeCount: number;
    pendingRipeCount: number;
    oldestRipeHours?: number;
    runsToday: number;
    dailyCap: number;
    stalled: boolean;
}
export interface MindStatusView {
    evolve: MindEvolveStatusView;
    imagine: {
        todayCount: number;
        target: number;
        lastAt?: string;
        lastHoursAgo?: number;
        due: boolean;
    };
}
export interface MemoryView {
    objective: number;
    subjective: number;
    recent: Array<{
        id: string;
        at: string;
        kind: string;
        text: string;
        source: string;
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
    mindStatus?: MindStatusView;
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
}
