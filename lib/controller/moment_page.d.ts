import type { KnowledgeEntry } from '../core/learn.js';
import type { EventRecord } from '../memory/events.js';
import type { MindEntry } from '../memory/mind.js';
import type { TodoRef } from '../memory/people_todo.js';
export type MomentSourceKind = 'todo' | 'event' | 'thought' | 'imagine' | 'learn';
export interface MomentPageEntry {
    id: string;
    source: MomentSourceKind;
    label: string;
    text: string;
    at: string;
    weight: number;
    pending: boolean;
    saidAt?: string;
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
    saidAt?: (id: string) => string | undefined;
}
export declare function buildMomentPage(input: MomentPageInput): MomentPage;
