import type { WeatherSettings } from '../config/weather.js';
import type { EventBus } from '../core/event_bus.js';
import type { PluginContext } from '../core/types.js';
import type { WeatherStore } from '../memory/weather.js';
import type { LearnSearchPort } from './learn_search.js';
import type { OfficialWeatherSource } from './weather_official.js';
export { createOfficialWeatherSource } from './weather_official.js';
export type WeatherCacheState = 'fresh' | 'missing' | 'expired' | 'location' | 'source';
export interface WeatherStatus {
    enabled: boolean;
    mode: 'auto' | 'manual';
    city: string;
    district: string;
    text: string;
    cacheState: WeatherCacheState;
    fetchedAt?: string;
    error?: string;
    sourceUrl?: string;
    sourceTitle?: string;
    sourceSnippet?: string;
    sky: string;
    ephem?: {
        sunrise?: string;
        sunset?: string;
        moonrise?: string;
        moonset?: string;
        moonPhase: number;
        moonIllum: number;
    };
    latitude?: number;
}
export interface WeatherService {
    peek(): string;
    forDate(date: string): string | undefined;
    refreshIfDue(): void;
    refreshNow(): Promise<void>;
    sky(): string;
    status(): WeatherStatus;
}
export interface WeatherServiceDeps {
    ctx: PluginContext;
    bus: EventBus;
    settings: {
        current(): WeatherSettings;
    };
    store: WeatherStore;
    official?: OfficialWeatherSource;
    search?: LearnSearchPort;
    fallbackSearch?: LearnSearchPort;
    strictSource?: boolean;
    now?: () => number;
    onProblem?: (message: string) => void;
}
export declare function createWeatherService(deps: WeatherServiceDeps): WeatherService;
