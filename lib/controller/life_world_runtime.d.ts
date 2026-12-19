import type { LifeSettings } from '../config/schema.js';
import type { DbHandle } from '../memory/db/connect.js';
import type { LifeCaseStore } from '../memory/life_case_store.js';
import type { LifeStateRuntime } from './life_state_runtime.js';
import { ZONES, ZONE_META, islandSlotOf, routineFor, type IslandBoard, type LifeClue, type LifeWorldState, type WorldTaste, type WorldView, type WeatherStatusLike } from '../core/world.js';
export interface LifeWorldRuntime {
    worldBeat(beat: {
        world?: unknown;
        island?: unknown;
    }, at?: number): void;
    prepareIsland(): Promise<void>;
    islandBoard(at?: number): IslandBoard;
    worldView(): WorldView | undefined;
    worldViewAt(at: number): WorldView | undefined;
    tasteNow(): WorldTaste;
    worldOf(): LifeWorldState;
    worldGo(move: unknown, at?: number): boolean;
}
export interface LifeWorldDeps {
    handle?: DbHandle;
    store: LifeCaseStore;
    settings: () => LifeSettings;
    lifeState: LifeStateRuntime;
    weatherStatus?: () => WeatherStatusLike | undefined;
    news?: (query: string) => Promise<unknown[]>;
    topics?: () => Array<{
        label: string;
        status: string;
        createdAt?: string;
    }>;
    disposition?: () => {
        initiative: number;
        curiosity: number;
        warmth: number;
    } | undefined;
    now?: () => number;
    onTrace?: (line: string) => void;
}
export declare function createLifeWorldRuntime(deps: LifeWorldDeps): LifeWorldRuntime;
export declare function islandDueNow(settings: LifeSettings, world: LifeWorldState | undefined, at: number): boolean;
export { ZONES, ZONE_META, islandSlotOf, routineFor, type LifeClue };
