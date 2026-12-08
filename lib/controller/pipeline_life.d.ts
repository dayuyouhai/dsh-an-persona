import type { LifePatch } from '../core/life_state.js';
import type { LifeStateApplyContext } from './life_state_runtime.js';
import type { PipelineDeps } from './pipeline_types.js';
export declare function applyLifePatches(deps: PipelineDeps, patches: LifePatch[] | undefined, context: LifeStateApplyContext): string | undefined;
