import type { FsmState } from '../fsm.js';
import type { TriggerSource } from '../../core/mode.js';
export interface PlannedAction {
    kind: 'silent' | 'speak';
    segments: string[];
    chars: number;
}
export interface GuardContext {
    state: FsmState;
    active: boolean;
    peripheral: Record<string, number>;
    now: number;
    recentSpeaks: number[];
    trigger: TriggerSource;
}
export type GuardVerdictKind = 'pass' | 'reject';
export interface GuardVerdict {
    name: string;
    verdict: GuardVerdictKind;
    reason?: string;
    detail?: string;
}
export interface Guard {
    name: string;
    order: number;
    check(action: PlannedAction, ctx: GuardContext): GuardVerdict;
}
export declare function pass(name: string, detail?: string): GuardVerdict;
export declare function reject(name: string, reason: string, detail?: string): GuardVerdict;
