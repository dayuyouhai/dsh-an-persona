import type { Guard, GuardContext, GuardVerdict, PlannedAction } from './guards/base.js';
export interface GuardChainResult {
    allowed: boolean;
    verdicts: GuardVerdict[];
    rejections: GuardVerdict[];
}
export declare function runGuards(action: PlannedAction, ctx: GuardContext, guards: readonly Guard[]): GuardChainResult;
