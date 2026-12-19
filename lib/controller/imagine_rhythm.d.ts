import type { MindEntry } from '../memory/mind.js';
import type { FeedInput } from './pipeline_types.js';
export declare const IMAGINE_DAILY_TARGET = 3;
export declare const IMAGINE_SPACING_MS: number;
export interface ImagineSeed {
    id: string;
    text: string;
}
export interface ImagineSeeds {
    a: ImagineSeed;
    b?: ImagineSeed;
}
export interface ImagineRhythm {
    todayCount: number;
    lastAt?: string;
    due: boolean;
}
export declare function imagineRhythm(entries: ReadonlyArray<MindEntry>, now: number): ImagineRhythm;
export declare function imagineShotInput(seeds: ImagineSeeds, allowMind: boolean): FeedInput;
