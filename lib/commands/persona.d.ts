import type { CommandDefinition } from '../core/types.js';
export interface RecallLine {
    text: string;
}
export interface PersonaCommandDeps {
    feed(text: string, mentions: boolean): Promise<string>;
    recall(query: string): string;
    state(): string;
    evolve(agent: {
        id: string;
    } | undefined): Promise<string>;
    drift(): Promise<string>;
    merge(): Promise<string>;
    rollback(version: number | undefined): string;
    profile(): string;
    set(field: string, value: string): string;
    version: string;
}
export declare function createPersonaCommand(deps: PersonaCommandDeps): CommandDefinition;
export declare const EVOLVE_NOTICE = "\u503E\u5411\u7531\u4EA4\u6D41\u81EA\u8BC4\uFF08\u6BCF\u6B21\u6574\u7406\u4EA7\u51FA\u65F6\u6253\u5206\uFF0C\u4E0D\u518D\u624B\u52A8\u89E6\u53D1\uFF09\uFF1B\u770B\u5F53\u524D\u503C\u7528 /persona state";
export interface PersonaStateInput {
    version: number | null;
    active: boolean;
    identity: string;
    composition: string;
    objective: number;
    subjectiveKeys: number;
    fsm: string;
    recentSpeaks: number;
    trace: {
        size: number;
        capacity: number;
        dropped: number;
    };
    growth: GrownTrait[];
}
export interface GrownTrait {
    text: string;
    why: string;
    appliedAt: string;
}
export declare function personaStateText(input: PersonaStateInput): string;
export declare function formatRecall(hits: RecallLine[]): string;
