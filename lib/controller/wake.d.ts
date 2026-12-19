import type { WakeSettings } from '../config/schema.js';
import type { KnowledgeEntry } from '../core/learn.js';
import type { FeedInput, PipelineResult } from './pipeline_types.js';
import type { WakeScheduler, WakeTrace } from './wake_scheduler.js';
import { buildImagineScene, type MomentBoardRow, type MomentFacts } from './wake_scene.js';
import { type ImagineSeeds } from './imagine_rhythm.js';
import { type SpeakQuiet } from './quiet_window.js';
import type { LifeRuntime } from './life_triage_runtime.js';
import type { EventRecord } from '../memory/events.js';
import type { Ledger } from '../memory/db/ledger.js';
import type { MindEntry } from '../memory/mind.js';
import type { TodoRef } from '../memory/people_todo.js';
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
    ownTimeEnabled?: () => boolean;
    speakQuiet?: () => SpeakQuiet;
    life?: LifeRuntime;
    imagineSeeds?: (offset?: number) => ImagineSeeds | undefined;
    todos: () => ReadonlyArray<TodoRef>;
    events: () => ReadonlyArray<EventRecord>;
    mindEntries: () => ReadonlyArray<MindEntry>;
    learnEntries: () => ReadonlyArray<KnowledgeEntry>;
    ledger: Ledger;
    momentFacts?: () => Pick<MomentFacts, 'lastEntry' | 'lastUser'> & {
        repliedSinceLastSpoke?: (lastSpokeAt: string) => boolean;
    };
    mood?: () => string[];
    board?: () => ReadonlyArray<MomentBoardRow>;
    random?: () => number;
    feed: (input: FeedInput) => Promise<PipelineResult>;
    dueReminders: () => ReadonlyArray<{
        id: string;
        text: string;
        firstAt: string;
        dueAt?: string;
        remindCount?: number;
    }>;
    markReminded: (ids: string[]) => number;
    append: (role: 'persona', text: string, why?: string, src?: 'wake', source?: string, unsent?: string) => string | undefined;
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
    feed: WakeHostDeps['feed'];
    append: WakeHostDeps['append'];
    deliver?: WakeHostDeps['deliver'];
    markThreadSpoken?: (id: string) => void;
    remember?: (entry: {
        text: string;
        why: string;
        weight?: number;
        basedOn?: string[];
    }) => void;
}): Promise<{
    spoke: boolean;
    segments: string[];
    why?: string;
}>;
export { buildImagineScene };
