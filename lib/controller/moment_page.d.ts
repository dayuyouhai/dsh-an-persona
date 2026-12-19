import type { KnowledgeEntry } from '../core/learn.js';
import type { EventRecord } from '../memory/events.js';
import type { MindEntry } from '../memory/mind.js';
import type { TodoRef } from '../memory/people_todo.js';
export type MomentSourceKind = 'todo' | 'event' | 'thought' | 'thread' | 'stance' | 'imagine' | 'learn';
export interface SaidMark {
    at: string;
    times: number;
}
export interface MomentPageEntry {
    id: string;
    source: MomentSourceKind;
    label: string;
    text: string;
    at: string;
    pending: boolean;
    saidAt?: string;
    saidTimes?: number;
}
export interface MomentPage {
    entries: MomentPageEntry[];
    hasPending: boolean;
}
export interface MomentPageInput {
    todos: ReadonlyArray<TodoRef>;
    events: ReadonlyArray<EventRecord>;
    mind: ReadonlyArray<MindEntry>;
    learn: ReadonlyArray<KnowledgeEntry>;
    now: number;
    limit?: number;
    said?: (id: string) => SaidMark | undefined;
    blocked?: ReadonlyArray<string>;
    random?: () => number;
}
export declare function buildMomentPage(input: MomentPageInput): MomentPage;
