import type { WakeSettings } from '../config/schema.js';
import type { FeedInput, PipelineResult } from './pipeline_types.js';
import type { WakeScheduler, WakeTrace } from './wake_scheduler.js';
import type { LifeRuntime } from './life_triage_runtime.js';
import type { WakeThought } from './mind_service.js';
export interface WakeDelivery {
    ok: boolean;
    source?: string;
    unsent?: string;
    panelOnly?: boolean;
}
export interface WakeHostDeps {
    active: () => boolean;
    settings: () => WakeSettings;
    lastWakeAt: () => string | undefined;
    markWake: (at: string) => void;
    lastTalkAt: () => string | undefined;
    hasUserTalkAfter: (at: string) => boolean;
    watermarkAt: () => string;
    life?: LifeRuntime;
    lastScene?: () => {
        his?: string;
        mine?: string;
        at?: string;
    } | undefined;
    nextThought?: () => WakeThought | undefined;
    imagineSeeds?: () => {
        a: string;
        b?: string;
    } | undefined;
    random?: () => number;
    remember: (entry: {
        text: string;
        why: string;
        weight?: number;
        basedOn?: string[];
    }) => void;
    markThreadSpoken?: (id: string) => void;
    feed: (input: FeedInput) => Promise<PipelineResult>;
    dueReminders: () => ReadonlyArray<{
        id: string;
        text: string;
        firstAt: string;
        dueAt?: string;
        remindCount?: number;
    }>;
    markReminded: (ids: string[]) => number;
    append: (role: 'persona', text: string, why?: string, src?: 'wake', source?: string, unsent?: string) => void;
    deliver?: (text: string) => Promise<WakeDelivery>;
    onTrace?: (entry: WakeTrace) => void;
    now?: () => number;
}
export type WakeRuntime = WakeScheduler;
export declare function setupWake(deps: WakeHostDeps): WakeRuntime;
export declare function runDebugWake(input: {
    scene: string[];
    thread?: {
        id?: string;
        text: string;
        why: string;
        weight?: number;
    };
    wakeEntry?: FeedInput['wakeEntry'];
    wakeAnchor?: FeedInput['wakeAnchor'];
    feed: WakeHostDeps['feed'];
    append: WakeHostDeps['append'];
    deliver?: WakeHostDeps['deliver'];
    markThreadSpoken?: (id: string) => void;
    remember?: WakeHostDeps['remember'];
}): Promise<{
    spoke: boolean;
    segments: string[];
    why?: string;
}>;
