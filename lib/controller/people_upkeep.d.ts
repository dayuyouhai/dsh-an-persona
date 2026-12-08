import type { InferPort } from '../llm/gateway.js';
import type { Ledger } from '../memory/db/ledger.js';
import type { PeopleRuntime } from '../memory/people_runtime.js';
interface UpkeepDeps {
    ledger: Ledger;
    people: PeopleRuntime;
    infer: InferPort;
    canRun: () => boolean;
    enabled: () => boolean;
    note: (...messages: string[]) => void;
    now?: () => number;
    idleTimeoutMs?: number;
}
export interface PeopleUpkeep {
    maybeRun(): Promise<void>;
    busy(): boolean;
}
export declare function createPeopleUpkeep(deps: UpkeepDeps): PeopleUpkeep;
export {};
