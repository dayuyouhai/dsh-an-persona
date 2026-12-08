import type { WakeHostDeps } from './wake.js';
import type { FeedInput, PipelineResult } from './pipeline_types.js';
import type { MindService } from './mind_service.js';
import type { MemoryHit } from '../memory/lookup_hit.js';
export interface MindDebugDeps {
    mind: MindService;
    feed: WakeHostDeps['feed'];
    append: WakeHostDeps['append'];
    deliver?: WakeHostDeps['deliver'];
    lookup: (request: {
        scope: 'chat' | 'events' | 'mind';
        query: string;
        limit?: number;
    }) => MemoryHit[];
    recentMessages: () => ReadonlyArray<{
        role: string;
        text: string;
        at?: string;
        src?: 'wake';
    }>;
}
export type MindDebugMode = 'normal' | 'imagine';
export interface MindDebugWiringDeps {
    mind: MindService;
    pipeline: {
        feed(input: FeedInput): Promise<PipelineResult>;
    };
    chat: {
        append(role: 'persona', text: string, why?: string, attachments?: never, src?: 'wake', source?: string): unknown;
        page(input: {
            limit: number;
        }): {
            messages: Array<{
                role: string;
                text: string;
                at?: string;
                src?: 'wake';
            }>;
        };
    };
    outbound: {
        deliver(text: string): Promise<{
            ok: boolean;
            source?: string;
        }>;
    };
    lookup: MindDebugDeps['lookup'];
}
export declare function setupMindDebug(deps: MindDebugWiringDeps): (mode: MindDebugMode) => Promise<MindDebugResult>;
export interface MindDebugResult {
    ok: true;
    spoke: boolean;
    segments: string[];
    why?: string;
    reason?: string;
}
export declare function createMindDebug(deps: MindDebugDeps): (mode: MindDebugMode) => Promise<MindDebugResult>;
