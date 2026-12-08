import { type ScopeKind } from '../core/scope.js';
export type ContextKind = ScopeKind;
export declare function contextKindOf(scope: string): ContextKind;
export declare function contextLinesFor(scope: string | ContextKind): string[];
export declare function relationRuleLines(kind: ContextKind): string[];
