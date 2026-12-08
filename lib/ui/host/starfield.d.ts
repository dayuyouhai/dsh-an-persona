import type { PersonaApiDeps } from './api_contract.js';
export interface StarfieldStarView {
    id: string;
    name: string;
    source: string;
    date: string;
    at: string;
    weight: number;
    rank: number;
    trank: number;
    theme?: string;
    bucket?: string;
    note?: string;
    moons?: string[];
    links?: string[];
}
export interface StarfieldPlanetView {
    id: string;
    name: string;
    total: number;
    stars: StarfieldStarView[];
}
export interface StarfieldGalaxyView {
    id: string;
    name: string;
    planets: StarfieldPlanetView[];
}
export interface StarfieldView {
    generatedAt: string;
    totals: Record<string, number>;
    galaxies: StarfieldGalaxyView[];
    empty: boolean;
    degraded: string[];
}
export declare function starfieldView(deps: PersonaApiDeps, now?: Date): Promise<StarfieldView>;
