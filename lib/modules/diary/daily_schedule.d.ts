export declare const DAILY_CLOSE_MINUTE = 10;
export declare const DAILY_CATCHUP_DAYS = 3;
export declare const DAILY_DIARY_BACKFILL_DAYS = 7;
export interface DailyTarget {
    date: string;
    phase: 'yesterday';
}
export declare function dailyTarget(now: number): DailyTarget | undefined;
export declare function completedDates(now: number, days?: number, limit?: number): string[];
