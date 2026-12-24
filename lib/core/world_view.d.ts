import type { LifeStateView } from './life_state.js';
import { type ClimateBand, type LifeWorldState, type Season, type WeatherKind, type WorldNews, type WorldTaste, type ZoneId } from './world.js';
export interface WeatherStatusLike {
    enabled: boolean;
    city: string;
    text: string;
    latitude?: number;
    ephem?: {
        sunrise?: string;
        sunset?: string;
        moonrise?: string;
        moonset?: string;
        moonPhase?: number;
        moonIllum?: number;
    };
}
export interface WorldEnv {
    season: Season;
    climate: ClimateBand;
    weather: {
        kind: WeatherKind;
        cond: string;
        temp: string;
    } | null;
    ephem: {
        sunrise: number;
        sunset: number;
        moonrise: number | null;
        moonset: number | null;
        moonPhase: number;
        moonIllum: number;
    } | null;
}
export declare function worldEnvOf(status: WeatherStatusLike | undefined, now: number): WorldEnv;
export interface IslandBoardClue {
    id: string;
    zone: ZoneId;
    zoneName: string;
    icon: string;
    label: string;
    title: string;
    text: string;
    exploredAt?: string;
    news?: WorldNews;
}
export interface IslandBoard {
    due: boolean;
    source: 'model' | 'missing';
    here: string[];
    walked: string[];
    taste: WorldTaste;
    clues: IslandBoardClue[];
    news: WorldNews[];
    prev: string[];
    env: WorldEnv;
    zone?: ZoneId;
    lastError?: string;
    attempts: number;
}
export declare function islandWalkOf(steps: ReadonlyArray<{
    at: string;
    kind?: string;
    place?: string;
    text?: string;
}>): string[];
export declare function islandBoardOf(input: {
    world: LifeWorldState | undefined;
    stateView: LifeStateView | undefined;
    now: number;
    env: WorldEnv;
    taste: WorldTaste;
    due: boolean;
    walked: string[];
}): IslandBoard;
export interface WorldClueView {
    id: string;
    zone: ZoneId;
    kind: 'model' | 'fallback';
    icon: string;
    label: string;
    title: string;
    text: string;
    news?: WorldNews;
    explored: boolean;
}
export interface WorldView {
    day: string;
    source: 'model' | 'missing';
    generatedAt?: string;
    lastError?: string;
    attempts?: number;
    zone?: ZoneId;
    nowMs: number;
    clues: WorldClueView[];
    news: WorldNews[];
    walked: string[];
    taste: WorldTaste;
    env: WorldEnv;
}
export declare function worldViewOf(world: LifeWorldState | undefined, stateView: LifeStateView | undefined, now: number, env: WorldEnv, taste: WorldTaste, walked: string[]): WorldView;
