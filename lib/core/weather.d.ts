export interface WeatherReading {
    condition: string;
    low?: number;
    high?: number;
    current?: number;
}
export declare function mentionsPlace(text: string, place: string): boolean;
export declare function conditionOf(text: string): string;
export declare function parseWeather(city: string, text: string): WeatherReading | undefined;
export declare function formatWeather(city: string, reading: WeatherReading | undefined, district?: string): string | undefined;
