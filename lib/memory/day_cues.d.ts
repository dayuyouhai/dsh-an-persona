export declare const CUES_VERSION = 1;
export declare const CUE_MAX_COUNT = 12;
export declare const CUE_MIN_CHARS = 2;
export declare const CUE_MAX_CHARS = 6;
export declare const GENERIC_CUES: ReadonlySet<string>;
export declare function cleanCues(value: unknown): string[];
export declare function dayCuesOfEntry(entry: {
    sections?: Array<{
        cues?: string[];
    }>;
} | undefined): string[];
export declare function cuePartsOfDay(entry: {
    sections?: Array<{
        id?: string;
        cues?: string[];
    }>;
}): Array<{
    part: string;
    cues: string[];
}>;
export declare function dayVectorText(body: unknown): string;
export declare function pickGenericCues(sectionsCues: string[][], maxRatio?: number, minSections?: number): Set<string>;
export interface DayCuesStatus {
    pendingCoverage: number;
    pendingAsks: number;
    pendingDayAsks: number;
    pendingFactAsks: number;
    running: boolean;
    waiting?: boolean;
    done: number;
    total: number;
    lastAt?: string;
    lastError?: string;
}
