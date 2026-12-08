import type { ToolDefinition } from '../../core/types.js';
import type { PersonaIdentity } from '../../memory/presets.js';
import type { RecordsDb } from '../../memory/db/store.js';
import type { Tracer } from '../../tracing/tracer.js';
export interface GetStateDeps {
    version: string;
    active: boolean;
    dataDir: string;
    schemaLoaded: boolean;
    tracer: Tracer;
    records?: RecordsDb;
    loop: () => {
        running: boolean;
        via: string;
    };
    profile: () => PersonaIdentity;
    stateVersion: () => number | null;
}
export interface StateSnapshot {
    plugin: {
        name: string;
        version: string;
        stage: string;
    };
    persona: {
        active: boolean;
        stateVersion: number | null;
        profile: PersonaIdentity;
    };
    trace: {
        level: string;
        size: number;
        capacity: number;
        dropped: number;
        total: number;
    };
    loop: {
        running: boolean;
        via: string;
    };
    storage: {
        dataDir: string;
        dbBytes: number;
        counts: {
            chat: number;
            objective: number;
            subjective: number;
            event: number;
            mind: number;
        };
    };
    config: {
        schemaLoaded: boolean;
    };
}
export declare function createGetStateTool(deps: GetStateDeps): ToolDefinition;
