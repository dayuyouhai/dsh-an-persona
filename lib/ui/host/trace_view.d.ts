import type { DebugKind } from '../../memory/debug_log.js';
import type { TraceRecord, TracerStats } from '../../tracing/tracer.js';
import type { PersonaApiDeps } from './api_contract.js';
export declare const TRACE_KIND_OPTIONS: {
    kind: string;
    label: string;
}[];
export declare function kindOfUrl(raw: string | null): DebugKind | undefined;
export declare function recentTrace(deps: PersonaApiDeps, limit: number, kind: DebugKind | undefined): {
    stats: TracerStats;
    source: 'log' | 'ring';
    kind: string;
    kinds: typeof TRACE_KIND_OPTIONS;
    records: TraceRecord[];
};
