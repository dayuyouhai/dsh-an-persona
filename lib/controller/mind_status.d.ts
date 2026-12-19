import type { MindEntry } from '../memory/mind.js';
import type { MindEvolveStatus } from './mind_evolve_runtime.js';
export interface MindStatus {
    evolve: MindEvolveStatus;
    imagine: {
        todayCount: number;
        target: number;
        lastAt?: string;
        lastHoursAgo?: number;
        due: boolean;
    };
}
export declare function buildMindStatus(deps: {
    evolve: MindEvolveStatus;
    entries: MindEntry[];
    now: number;
}): MindStatus;
