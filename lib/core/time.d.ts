export type DayRelation = 'today' | 'yesterday' | 'before-yesterday' | 'older';
export declare function dayRelation(at: number, now: number): DayRelation;
export declare function nowLine(at: number, weather?: string, sky?: string): string;
export declare function agoLabel(at: string | undefined, now: number): string;
export declare function elapsedPhrase(at: string | undefined, now: number): string;
export declare function gapOpening(lastUserAt: string | undefined, now: number, lastTalkAt?: string, lastTalkIsWake?: boolean): {
    head: string;
    resume: boolean;
};
export declare function localTimeZone(): string;
export declare function localTime(iso: string, now?: number): string;
export declare function localDateKey(at?: number | string): string;
export declare function localStamp(iso: string): string;
export declare function localClock(iso: string): string;
export declare function localDateLabel(dateKey: string): string;
export declare function localHour(at?: number | string): number;
export declare function localMinute(at?: number | string): number;
export declare function localDay(iso: string, now?: number): string;
export declare function localTimeAgo(iso: string, now?: number): string;
