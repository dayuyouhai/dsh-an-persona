import type { Impression } from './people_belief.js';
import type { TodoDraft } from './todo_drafts.js';
export interface TodoView {
    id: string;
    text: string;
    why: string;
    weight: number;
    lastAt: string;
    dueAt?: string;
    remindedAt?: string;
    remindCount?: number;
    lastRemindAt?: string;
    state: 'open' | 'expired' | 'closed';
}
export interface DraftView {
    id: string;
    text: string;
    at: string;
    dueAt?: string;
    askedAt?: string;
    quote?: string;
    action?: string;
    done?: string;
}
export declare function todoViews(list: Impression[], now?: number): TodoView[];
export declare function draftViews(drafts: TodoDraft[], impressions?: Impression[]): DraftView[];
