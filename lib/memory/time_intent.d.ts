export type Daypart = 'early' | 'morning' | 'forenoon' | 'noon' | 'afternoon' | 'evening' | 'night' | 'justNow';
export interface TimeIntent {
    since: string;
    until: string;
    label: string;
    date?: string;
    daypart?: Daypart;
}
export declare function parseTimeIntent(text: string, now?: number | Date): TimeIntent | undefined;
export declare function wantsRecordByTime(text: string): boolean;
export declare function wantsTalkByTime(text: string): boolean;
