import type { Disposer } from './types.js';
export interface Clock {
    now(): number;
}
export interface TimerService {
    interval(callback: () => void, delay: number): Disposer;
    timeout(callback: () => void, delay: number): Disposer;
}
export declare const systemClock: Clock;
export declare const systemTimer: TimerService;
