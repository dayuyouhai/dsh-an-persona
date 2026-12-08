export interface WeatherCodeCity {
    code?: string;
    districts?: Record<string, string>;
}
export interface WeatherCodeIndex {
    version: number;
    cities: Record<string, WeatherCodeCity>;
}
export interface WeatherCodeMatch {
    code: string;
    cityCode: string;
    districtMatched: boolean;
}
export declare function weatherPlaceForms(name: string): string[];
export declare function resolveWeatherCode(index: WeatherCodeIndex, city: string, district: string): WeatherCodeMatch | undefined;
