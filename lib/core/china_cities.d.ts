export interface CityPoint {
    name: string;
    lat: number;
    lon: number;
}
export declare const CHINA_CITIES: ReadonlyArray<CityPoint>;
export declare function nearestCity(lat: number, lon: number): {
    name: string;
    distanceKm: number;
} | undefined;
export declare function cityCoordinates(name: string): {
    lat: number;
    lon: number;
} | undefined;
