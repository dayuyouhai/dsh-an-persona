import { type AttachmentPickupRuntime } from './attachment_pickup.js';
import type { ReplyDecision, ReplySettings, ReplyState } from '../config/reply.js';
import type { StoredAttachment } from '../core/attachment.js';
import type { SubpluginActionContext } from '../core/subplugin.js';
import type { Ledger } from '../memory/db/ledger.js';
import type { DaySummaryStore } from '../memory/day_summary.js';
import type { SessionSummaryStore } from '../memory/session_summary.js';
import type { TurnCommitStore } from '../memory/turn_commit.js';
import type { MemoryHit } from '../memory/lookup_hit.js';
import type { SelfStats } from '../memory/self_stats.js';
import type { PipelineWiringDeps } from './pipeline_wiring.js';
import type { LifeRuntime } from './life_triage_runtime.js';
import type { ActionRun } from '../kernel/contracts/actions.js';
import type { Guard } from '../behavior/guards/base.js';
import type { PersonaRuntime } from '../memory/persona_runtime.js';
import type { PeopleRuntime } from '../memory/people_runtime.js';
import type { MindService } from './mind_service.js';
import type { EventBus } from '../core/event_bus.js';
import type { Tracer } from '../tracing/tracer.js';
import type { SubjectiveLog } from '../memory/subjective.js';
import type { ObjectiveLog } from '../memory/objective.js';
import type { LookupRequest } from '../memory/lookup.js';
export interface LaneChat {
    append(role: 'user' | 'persona', text: string, why?: string, attachments?: StoredAttachment[], src?: 'wake', source?: string): unknown;
    recent(limit: number): Array<{
        at: string;
        role: 'user' | 'persona';
        text: string;
        why?: string;
        src?: 'wake';
    }>;
    lastUserAt?(before?: string): string | undefined;
}
export interface LaneHostDeps {
    chatLog: LaneChat;
    day: DaySummaryStore;
    session: SessionSummaryStore;
    turnCommits?: TurnCommitStore;
    objective: ObjectiveLog;
    chatOf: (scope: string) => LaneChat;
    objectiveOf: (scope: string) => ObjectiveLog;
    subjective: SubjectiveLog;
    guards: Guard[];
    persona: PersonaRuntime;
    people: PeopleRuntime;
    mind: MindService;
    tracer: Tracer;
    bus: EventBus;
    reasoner: PipelineWiringDeps['reasoner'];
    reasonerName: () => string;
    brief: (inner?: boolean) => string;
    selfStats?: () => SelfStats;
    lifeToday?: () => string[];
    life?: () => LifeRuntime | undefined;
    briefOf?: (scope: string, inner?: boolean) => string;
    constitutionOf?: (scope: string) => string;
    active: () => boolean;
    reply?: {
        current(): ReplySettings;
        state(scope: string): ReplyState;
        noteDecision(scope: string, decision: ReplyDecision): void;
    };
    lookupCeil?: () => number;
    mark: (title: string, basedOn: string[]) => void;
    historyLimit: () => number;
    rescheduleRemind: () => void;
    ownerLookup: (request: LookupRequest) => Promise<MemoryHit[]>;
    guestLookup?: (request: LookupRequest) => MemoryHit[];
    pickup?: AttachmentPickupRuntime;
    autoRecall: PipelineWiringDeps['autoRecall'];
    recallUsage?: PipelineWiringDeps['recallUsage'];
    ownWords?: PipelineWiringDeps['ownWords'];
    learn?: PipelineWiringDeps['learn'];
    claimIdentity: (claim: {
        claim: string;
        evidence: string;
        confidence: number;
    }) => void;
    factGate?: PipelineWiringDeps['factGate'];
    ledger: Ledger;
    actions?: () => Array<{
        name: string;
        description: string;
        parameters?: Record<string, string>;
    }>;
    runAction?: (name: string, args: Record<string, unknown>, context: SubpluginActionContext) => Promise<ActionRun>;
}
export declare function createLaneDepsFactory(host: LaneHostDeps): (scope: string) => PipelineWiringDeps;
export declare function createLaneRecorder(host: Pick<LaneHostDeps, 'chatLog' | 'chatOf'>): (scope: string, role: 'user' | 'persona', text: string, source?: string, attachments?: StoredAttachment[]) => string | undefined;
