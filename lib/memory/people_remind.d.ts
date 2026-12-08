import type { Impression } from '../memory/people_belief.js';
export interface RemindPolicy {
    gapMs: number;
    maxTimes: number;
}
export declare const REMIND_POLICY_DEFAULTS: RemindPolicy;
export declare function isDueReminder(item: Impression, now?: number, policy?: RemindPolicy): boolean;
export declare function markReminded(list: Impression[], ids: string[], now?: number, policy?: RemindPolicy): Impression[];
export declare function settleReminded(list: Impression[], now?: number, policy?: RemindPolicy): Impression[];
export declare function dueReminders(list: Impression[], now?: number, policy?: RemindPolicy): Impression[];
export declare function setDue(list: Impression[], entries: Array<{
    id: string;
    at: string;
}>): Impression[];
export declare function nextDueReminder(list: Impression[], now?: number, policy?: RemindPolicy): {
    item: Impression;
    fireAt: number;
} | undefined;
