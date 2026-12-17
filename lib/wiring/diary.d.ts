import type { MindService } from '../controller/mind_service.js';
import type { WeatherService } from '../controller/weather_service.js';
import type { DiaryModuleDeps } from '../modules/diary/runtime.js';
import type { LifeCaseStore } from '../memory/life_case_store.js';
import type { PeopleRuntime } from '../memory/people_runtime.js';
import type { WiringContext } from './context.js';
export interface DiaryWiring {
    life: () => LifeCaseStore;
    mind: MindService;
    people: PeopleRuntime;
    weather: WeatherService;
    beforeWrite: () => Promise<void>;
    name: () => string;
    observations?: () => Array<{
        text: string;
    }>;
    adopt?: (text: string) => {
        ok: boolean;
        error?: string;
    };
    searchDayDates?: (query: string) => Promise<string[]>;
}
export declare function wireDiary(ctx: WiringContext, extra: DiaryWiring): DiaryModuleDeps;
