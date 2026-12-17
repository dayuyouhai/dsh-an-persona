import type { EventRecord } from '../../memory/events.js';
export interface RawSection {
    title: string;
    summary: string;
    events: number[];
    cues: string[];
}
export interface RawDay {
    headline: string;
    sections: RawSection[];
}
export interface WorkSection {
    title: string;
    summary: string;
    eventIndexes: number[];
    eventIds: string[];
    chatIds: string[];
    from: string;
    to: string;
    startMs: number;
    weight: number;
    cues: string[];
    cuesVersion?: number;
}
export interface BuiltSection {
    from: string;
    to: string;
    title: string;
    summary: string;
    eventIds: string[];
    chatIds?: string[];
    weight: number;
    cues?: string[];
    cuesVersion?: number;
}
export declare function parseRaw(raw: string): RawDay | undefined;
export declare function parseSection(raw: string): RawSection | undefined;
export declare function buildEntry(raw: RawDay, events: EventRecord[]): {
    headline: string;
    sections: BuiltSection[];
};
export declare function buildSection(raw: RawSection, events: EventRecord[], from: string, to: string): WorkSection;
export declare function resolveModelName(model: {
    provider?: string;
    model?: string;
}): string | undefined;
