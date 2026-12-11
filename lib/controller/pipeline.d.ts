import { type Pipeline, type PipelineDeps, type PipelineResult } from './pipeline_types.js';
export declare function summarizePipelineResult(result: PipelineResult): string;
export declare function createPipeline(deps: PipelineDeps): Pipeline;
