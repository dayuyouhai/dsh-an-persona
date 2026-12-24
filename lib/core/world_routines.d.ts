import type { DayPhase, Season, WeatherKind, WorldTaste, ZoneId } from './world.js';
export type ActionKind = 'read' | 'look' | 'make' | 'listen' | 'walk' | 'play';
export interface RoutineItem {
    icon: string;
    label: string;
    title: string;
    text: string;
    act: ActionKind;
    weathers?: WeatherKind[];
}
export interface RoutineTables {
    base: Record<ZoneId, Record<DayPhase, RoutineItem[]>>;
    weather: Record<ZoneId, Record<WeatherKind, string[]>>;
    season: Record<ZoneId, Record<Season, string[]>>;
}
export declare const ROUTINES: RoutineTables;
export declare function actionKindOf(text: string): ActionKind | undefined;
export declare function routineFor(zone: ZoneId, now: number, weatherKind: WeatherKind | null, taste?: WorldTaste): RoutineItem;
export declare function routinePair(zone: ZoneId, now: number, weatherKind: WeatherKind | null, taste?: WorldTaste): [RoutineItem, RoutineItem];
