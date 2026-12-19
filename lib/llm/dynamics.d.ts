import { type Disposition } from '../memory/disposition.js';
import type { SubjectiveLog } from '../memory/subjective.js';
import type { PluginContext } from '../core/types.js';
export interface DynamicsDeps {
    disposition: () => Disposition;
    subjective: Pick<SubjectiveLog, 'current'>;
    voice?: () => string;
    weather?: () => string;
    sky?: () => string;
    now?: () => number;
    includeState?: () => boolean;
}
export declare function registerDynamicsContext(ctx: PluginContext, text: (inner?: boolean) => string, note: (message: string) => void): void;
export declare function createDynamics(deps: DynamicsDeps): (inner?: boolean) => string;
export declare function createMinimalDynamics(deps: Pick<DynamicsDeps, 'disposition' | 'subjective'>): (inner?: boolean) => string;
export declare function createBriefByScope(full: (inner?: boolean) => string, minimal: (inner?: boolean) => string): (scope: string, inner?: boolean) => string;
