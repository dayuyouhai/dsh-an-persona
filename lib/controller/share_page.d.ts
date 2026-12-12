import type { KnowledgeEntry } from '../core/learn.js';
import type { EventRecord } from '../memory/events.js';
import type { MindEntry } from '../memory/mind.js';
import type { TodoRef } from '../memory/people_todo.js';
export type ShareSourceKind = 'todo' | 'event' | 'thought' | 'imagine' | 'learn';
export interface SharePageEntry {
    id: string;
    source: ShareSourceKind;
    label: string;
    text: string;
    at: string;
    weight: number;
    signature: string;
    pending: boolean;
}
export interface SharePage {
    entries: SharePageEntry[];
    signature: string;
    hasPending: boolean;
}
export interface SharePageInput {
    todos: ReadonlyArray<TodoRef>;
    events: ReadonlyArray<EventRecord>;
    mind: ReadonlyArray<MindEntry>;
    learn: ReadonlyArray<KnowledgeEntry>;
    now: number;
    limit?: number;
}
export type ShareCooling = (id: string, pending: boolean, now: number) => boolean;
export declare function buildSharePage(input: SharePageInput, cooling?: ShareCooling): SharePage;
