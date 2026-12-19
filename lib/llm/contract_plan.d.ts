import type { LifePlanOp } from '../core/life_plan.js';
export declare const PLAN_OP_LIMIT = 4;
export declare function parsePlanOps(raw: unknown): LifePlanOp[] | undefined;
