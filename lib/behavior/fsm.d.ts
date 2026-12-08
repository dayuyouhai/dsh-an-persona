export type FsmState = 'idle' | 'active' | 'exiting';
export type FsmEvent = {
    type: 'mention';
} | {
    type: 'wake';
} | {
    type: 'reply';
} | {
    type: 'silence';
    minutes: number;
} | {
    type: 'reset';
};
export interface FsmConfig {
    silenceMinutes: number;
    exitAfterMinutes: number;
}
export declare const DEFAULT_FSM_CONFIG: FsmConfig;
export interface FsmTransition {
    state: FsmState;
    rule: string;
    changed: boolean;
}
export declare function transition(state: FsmState, event: FsmEvent, config?: FsmConfig): FsmTransition;
export declare function canSpeak(state: FsmState): boolean;
