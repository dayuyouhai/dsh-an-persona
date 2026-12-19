import type { ParsedAction } from '../llm/action_parser.js';
import type { LifeStateApplyContext } from './life_state_runtime.js';
import type { PipelineDeps } from './pipeline_types.js';
export declare function applyLifePatches(deps: PipelineDeps, parsed: Pick<ParsedAction, 'life' | 'plan' | 'world' | 'island'>, context: LifeStateApplyContext): string | undefined;
