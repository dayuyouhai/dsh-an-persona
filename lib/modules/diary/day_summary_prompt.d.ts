import type { EventRecord } from '../../memory/events.js';
export interface DaySummaryMaterial {
    date: string;
    today: string;
    events: EventRecord[];
    weather?: string;
    session?: string;
    mind?: string[];
    newPeople?: string[];
    moments?: string[];
    life?: string[];
    island?: string[];
}
export interface DaySectionMaterial {
    date: string;
    today: string;
    from: string;
    to: string;
    events: EventRecord[];
    weather?: string;
    mind?: string[];
    session?: string;
    newPeople?: string[];
    moments?: string[];
    life?: string[];
    island?: string[];
}
export declare function dayEventLines(events: EventRecord[]): string;
export declare function buildDaySummaryPrompt(material: DaySummaryMaterial): {
    system: string;
    material: string;
    prompt: string;
    user: string;
};
export declare function buildDaySectionPrompt(material: DaySectionMaterial): {
    system: string;
    material: string;
    prompt: string;
    user: string;
};
