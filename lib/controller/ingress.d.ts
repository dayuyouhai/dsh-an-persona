import { type LaneOptions } from './lane.js';
import type { PipelineWiringDeps } from './pipeline_wiring.js';
import { type IncomingMedia, type PromptAttachment, type StoredAttachment } from '../core/attachment.js';
import type { IngestedMedia } from './platform_media.js';
export interface IngressFeedInput {
    scope: string;
    text: string;
    mentions?: boolean;
    admitted?: true;
    attachments?: PromptAttachment[];
    media?: IncomingMedia[];
    onSegment?: (text: string, index: number) => void;
}
export interface IngressReply {
    planKind: string;
    segments: string[];
    reason?: string;
    gatingRule: string;
    skipped?: boolean;
}
export interface IngressLaneStatus {
    scope: string;
    pending: number;
}
export interface Ingress {
    feed(input: IngressFeedInput): Promise<IngressReply>;
    lanes(): IngressLaneStatus[];
    pending(scope: string): number;
}
export interface IngressDeps {
    laneDeps: (scope: string) => PipelineWiringDeps;
    record: (scope: string, role: 'user' | 'persona', text: string, source?: string, attachments?: StoredAttachment[]) => string | undefined;
    afterTurn?: (scope: string) => void;
    ingestMedia?: (media: IncomingMedia) => Promise<IngestedMedia | undefined>;
    note: (message: string) => void;
    laneOptions?: (scope: string) => LaneOptions;
    markActive?: (scope: string) => void;
    resolveScope?: (scope: string) => string;
}
export declare function createIngress(deps: IngressDeps): Ingress;
