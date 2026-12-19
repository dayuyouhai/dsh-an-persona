import type { MindMove } from '../memory/mind_evolve.js';
import type { LiveCluster } from '../memory/mind_stage.js';
export interface MindEvolvePrompt {
    system: string;
    material: string;
    prompt: string;
}
export declare function buildMindEvolvePrompt(cluster: LiveCluster, now: number): MindEvolvePrompt;
export type MindEvolveParse = {
    ok: true;
    move: MindMove;
} | {
    ok: false;
    reason: 'not-json' | 'bad-action' | 'bad-fields';
};
export declare function parseMindEvolveOutput(raw: string, cluster: LiveCluster): MindEvolveParse;
