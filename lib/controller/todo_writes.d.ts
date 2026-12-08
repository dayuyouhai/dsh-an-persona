import type { TodoWrites } from '../memory/people_todo.js';
export interface TodoWriteDeps {
    note: (text: string, meta: Record<string, string | number | boolean>) => void;
    settleTodos?: ((ids: string[]) => number) | undefined;
    confirmTodos?: ((ids: string[]) => number) | undefined;
    askTodos?: ((ids: string[]) => number) | undefined;
    setDueTodos?: ((entries: Array<{
        id: string;
        at: string;
    }>) => number) | undefined;
    draftTodos?: ((entries: Array<{
        text: string;
        at?: string;
        why?: string;
        quote?: string;
        action?: string;
        done?: string;
    }>) => number) | undefined;
}
export interface TodoWriteReport {
    kind: 'settle' | 'draft' | 'confirm' | 'ask' | 'remind';
    asked: number;
    changed: number;
    failed: boolean;
}
export declare function applyTodoWrites(deps: TodoWriteDeps, writes: TodoWrites): TodoWriteReport[];
