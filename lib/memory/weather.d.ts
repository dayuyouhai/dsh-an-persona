import type { RecordsDb } from './db/store.js';
export declare const WEATHER_KIND = "weather";
export interface WeatherEntry {
    id: string;
    date: string;
    city: string;
    district: string;
    text: string;
    fetchedAt: string;
    sourceUrl?: string;
    sourceTitle?: string;
    sourceSnippet?: string;
}
export interface WeatherStore {
    get(date: string): WeatherEntry | undefined;
    put(input: {
        date: string;
        city: string;
        district?: string;
        text: string;
        fetchedAt?: string;
        sourceUrl?: string;
        sourceTitle?: string;
        sourceSnippet?: string;
    }): WeatherEntry | undefined;
}
export declare function weatherId(date: string): string;
export declare function createWeatherStore(db: RecordsDb | undefined): WeatherStore;
