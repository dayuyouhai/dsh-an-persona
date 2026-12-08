import type { PluginContext } from '../core/types.js';
export interface PersonaCommandWiringDeps {
    version: string;
    feed(text: string, mentions: boolean): Promise<string>;
    recall(query: string): string;
    state(): string;
    profile(): string;
    set(field: string, value: string): string;
    evolve(): Promise<string>;
    drift(): Promise<string>;
    merge(): Promise<string>;
    rollback(version: number | undefined): string;
    note: (message: string) => void;
}
export interface CommandRegistrationState {
    registered: boolean;
    name: string;
    detail?: string;
}
export declare function registerPersonaCommand(ctx: PluginContext, deps: PersonaCommandWiringDeps): CommandRegistrationState;
