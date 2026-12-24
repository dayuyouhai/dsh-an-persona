import { type LifeStateView } from './life_state.js';
import { type ActionKind } from './world_routines.js';
export { ROUTINES, actionKindOf, routineFor, routinePair, type ActionKind, type RoutineItem, type RoutineTables } from './world_routines.js';
export type ZoneId = 'mountain' | 'study' | 'home' | 'work' | 'play' | 'beach';
export declare const ZONES: ZoneId[];
export declare const ZONE_META: Record<ZoneId, {
    name: string;
    area: string;
}>;
export declare const ZONE_SIGHTS: Record<ZoneId, string[]>;
export interface WorldNews {
    title: string;
    source: string;
    url: string;
    publishedAt?: string;
}
export interface LifeClue {
    id: string;
    zone: ZoneId;
    icon: string;
    label: string;
    title: string;
    text: string;
    news?: WorldNews;
    exploredAt?: string;
}
export interface LifeWorldState {
    day?: string;
    generatedAt?: string;
    triedSlot?: string;
    attempts: number;
    lastAttemptAt?: string;
    lastError?: string;
    clues: LifeClue[];
    prev: string[];
    news: WorldNews[];
    newsDay?: string;
    newsTried: number;
}
export declare function emptyWorldState(): LifeWorldState;
export type DayPhase = 'dawn' | 'morning' | 'afternoon' | 'dusk' | 'night';
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type WeatherKind = 'clear' | 'cloudy' | 'rain' | 'snow' | 'wind' | 'fog';
export type ClimateBand = 'tropical' | 'subtropical' | 'temperate' | 'boreal';
export declare function seasonOf(now: number): Season;
export declare function dayPhaseOf(now: number): DayPhase;
export declare function weatherKindOf(text: string): WeatherKind | null;
export declare function condOf(text: string): string;
export declare function tempOf(text: string): string;
export declare const TASTE_HALF_LIFE_DAYS = 7;
export declare const TASTE_THRESHOLD = 1.5;
export declare const TASTE_WINDOW_DAYS = 60;
export declare const IDLE_DAYS = 3;
export interface WorldTaste {
    zones: Array<{
        zone: ZoneId;
        name: string;
    }>;
    actions: string[];
    kinds: ActionKind[];
    topics: string[];
    idle?: Array<{
        zone: ZoneId;
        name: string;
        days: number | null;
    }>;
    hint?: string;
}
export declare const EMPTY_TASTE: WorldTaste;
export declare function tasteScore(ageDays: number): number;
export interface WorldTasteInput {
    steps: ReadonlyArray<{
        at: string;
        place?: string;
        activity?: string;
        kind?: string;
        action?: string;
    }>;
    topics: ReadonlyArray<{
        label: string;
        status: string;
        createdAt?: string;
    }>;
    disposition?: {
        initiative: number;
        curiosity: number;
        warmth: number;
    } | undefined;
    now: number;
}
export declare function tasteOf(input: WorldTasteInput): WorldTaste;
export declare function climateOf(lat: number | undefined): ClimateBand;
export declare function hmHours(hm: string | undefined): number | undefined;
export declare function islandSlotOf(now: number): string;
export declare function islandDue(settings: {
    enabled: boolean;
    worldEnabled?: boolean;
}, world: LifeWorldState, now: number): boolean;
export declare const NEWS_QUERIES: string[];
export declare function worldNewsFromHits(hits: ReadonlyArray<{
    title?: string;
    url?: string;
    snippet?: string;
    publishedAt?: string;
}>): WorldNews[];
export declare const ISLAND_MIN = 6;
export declare const ISLAND_MAX = 12;
export declare const ZONE_CLUE_MAX = 3;
export declare function normalizeIslandOutput(raw: unknown, news: WorldNews[], newsDay: string | undefined, today: string): {
    clues?: LifeClue[];
    error?: string;
    missingAsk?: boolean;
};
export interface ResolvedWorldGo {
    zone: ZoneId;
    zoneName: string;
    clueId?: string;
    doing?: string;
}
export declare function resolveWorldGo(raw: unknown, world: LifeWorldState | undefined, _at: number): ResolvedWorldGo | undefined;
export declare function zoneOfState(view: LifeStateView | undefined): ZoneId | undefined;
export { islandWalkOf, islandBoardOf, worldEnvOf, worldViewOf, type IslandBoard, type IslandBoardClue, type WeatherStatusLike, type WorldClueView, type WorldEnv, type WorldView, } from './world_view.js';
