import type { CommitmentIntent, RemindIntent } from './contract.js';
export declare function refList(raw: unknown): number[] | undefined;
export declare function remindList(raw: unknown, nowMs: number, max: number): RemindIntent[] | undefined;
export declare function commitmentList(raw: unknown, max: number): CommitmentIntent[] | undefined;
