import type { Impression } from '../memory/people_belief.js';
export interface RemindSceneInput {
    due: ReadonlyArray<Pick<Impression, 'id' | 'text' | 'dueAt' | 'firstAt'>>;
    now: number;
}
export declare function buildRemindScene(input: RemindSceneInput): string[];
