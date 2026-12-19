import type { DbHandle } from './db/connect.js';
import type { Ledger } from './db/ledger.js';
import { type LifeClue, type WorldNews, type ZoneId } from '../core/world.js';
export interface LifeWorldWrites {
    setIsland(input: {
        day: string;
        clues: LifeClue[];
        news: WorldNews[];
    }, now: number): void;
    setNews(day: string, news: WorldNews[], tried: number, now: number): void;
    noteIslandAttempt(error: string | undefined, now: number): void;
    worldMove(input: {
        at: number;
        zone: ZoneId;
        zoneName: string;
        clueId?: string;
        doing?: string;
    }): void;
}
export declare function createLifeWorldWrites(handle: DbHandle | undefined, ledger: Ledger): LifeWorldWrites;
