export interface MoonPhase {
    name: string;
    illumination: number;
    ageDays: number;
    fraction: number;
}
export declare function moonPhase(at: number): MoonPhase;
export interface SkyDay {
    sunrise?: string;
    sunset?: string;
    moonrise?: string;
    moonset?: string;
    phase: string;
    illumination: number;
    ageDays: number;
    phaseFraction: number;
}
export declare function skyOf(at: number, latitude: number, longitude: number): SkyDay;
export declare function skyLine(at: number, latitude: number, longitude: number): string;
