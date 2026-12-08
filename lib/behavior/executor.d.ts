import type { PlannedAction } from './guards/base.js';
export interface ExecutionPlan {
    kind: 'silent' | 'speak';
    segments: string[];
    totalChars: number;
    reason?: string;
}
export declare function planExecution(action: PlannedAction): ExecutionPlan;
