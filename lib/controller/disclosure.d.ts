import type { ReasonInput } from '../llm/contract.js';
export type { Audience } from '../core/scope.js';
export { audienceOf } from '../core/scope.js';
export declare function discloseReasonInput(input: ReasonInput, scope: string): ReasonInput;
