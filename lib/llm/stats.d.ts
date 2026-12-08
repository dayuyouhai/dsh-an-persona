import type { SelfStats } from '../memory/self_stats.js';
import type { SessionLearnItem } from '../memory/session_learn.js';
export declare function statsLine(stats: SelfStats): string;
export declare function sessionLearnLines(items: SessionLearnItem[] | undefined): string[];
