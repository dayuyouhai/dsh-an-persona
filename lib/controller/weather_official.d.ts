import { type WeatherReading } from '../core/weather.js';
export interface OfficialWeatherHit {
    reading: WeatherReading;
    districtMatched: boolean;
    sourceUrl: string;
    sourceTitle: string;
    sourceSnippet: string;
}
export interface OfficialWeatherSource {
    read(input: {
        city: string;
        district: string;
        now: number;
    }): Promise<OfficialWeatherHit | undefined>;
}
export interface OfficialWeatherOptions {
    root?: string;
    fetchImpl?: typeof fetch;
}
export declare function extractJsObject(text: string, marker: string): unknown;
export declare function parseOfficialWeatherText(currentText: string, forecastText: string, input: {
    city: string;
    district: string;
    code: string;
    now: number;
}): OfficialWeatherHit | undefined;
export declare function createOfficialWeatherSource(options?: OfficialWeatherOptions): OfficialWeatherSource;
