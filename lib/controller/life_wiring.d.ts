import type { LifeSettings } from '../config/schema.js';
import type { DbHandle } from '../memory/db/connect.js';
import type { Ledger } from '../memory/db/ledger.js';
import type { PersonaLife } from '../memory/presets.js';
import type { Disposition } from '../memory/disposition.js';
import type { WeatherStatusLike } from '../core/world.js';
import type { LearnRuntime } from './learn_runtime.js';
import type { FeedInput, PipelineResult, SearchPort } from './pipeline_types.js';
import { createLifeCaseStore } from '../memory/life_case_store.js';
import { type LifeRuntime } from './life_triage_runtime.js';
import { type LifeStateRuntime } from './life_state_runtime.js';
export interface LifeWiringDeps {
    handle: DbHandle | undefined;
    ledger: Ledger;
    lifeSettings: {
        current(): LifeSettings;
    };
    persona: {
        profile(): {
            life: PersonaLife;
        };
        disposition?(): Disposition | undefined;
    };
    pipeline: {
        feed(input: FeedInput): Promise<PipelineResult>;
    };
    chat: {
        recent(limit: number): Array<{
            id: string;
            role: 'user' | 'persona';
            text: string;
            at: string;
        }>;
    };
    people: {
        ownerCard(): {
            who: string;
        };
        cards(): Array<{
            who: string;
        }>;
        calls(): string[];
    };
    weather: {
        current(): {
            city: string;
            district: string;
        };
        status?(): WeatherStatusLike | undefined;
    };
    learn?: LearnRuntime;
    lifeState?: LifeStateRuntime;
    now?: () => number;
    random?: () => number;
    onTrace?: (line: string) => void;
}
export declare function setupLife(deps: LifeWiringDeps): {
    store: ReturnType<typeof createLifeCaseStore>;
    runtime: LifeRuntime;
    search?: SearchPort;
};
