import type { Impression } from '../memory/people_belief.js';
import type { TodoDraft } from './todo_drafts.js';
export interface TodoRef {
    id: string;
    text: string;
    kind: 'todo' | 'draft';
    askedAt?: string;
    dueAt?: string;
    remindedAt?: string;
}
export declare function buildTodos(list: Impression[], drafts?: TodoDraft[], limit?: number): TodoRef[];
export declare const TODO_SETTLE_RULE: string[];
export declare const TODO_INTAKE_RULES: string[];
export interface CommitmentInput {
    text: string;
    quote: string;
    action: string;
    done: string;
}
export declare function quoteInTexts(quote: string, texts: readonly string[]): boolean;
export declare function buildTodoBlock(todos: TodoRef[], now?: number): string;
export declare function pickRefs(todos: TodoRef[], refs: number[] | undefined): TodoRef[];
export interface TodoWrites {
    settle: string[];
    confirm: string[];
    ask: string[];
    remind: Array<{
        id: string;
        at: string;
    }>;
    draft: Array<{
        text: string;
        at?: string;
        why?: string;
        quote?: string;
        action?: string;
        done?: string;
    }>;
}
export declare function planTodoWrites(todos: TodoRef[], output: {
    settle?: number[];
    confirm?: number[];
    ask?: number[];
    remind?: Array<{
        no?: number;
        text?: string;
        at: string;
        quote?: string;
    }>;
    commitment?: CommitmentInput[];
}): TodoWrites;
export declare function pendingProposals(drafts: TodoDraft[]): TodoDraft[];
