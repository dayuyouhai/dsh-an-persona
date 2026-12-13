import { createModelSlot } from './slot.js';
import type { InferPort } from './gateway.js';
import type { PersonaSource } from '../kernel/contracts/persona.js';
import type { AdmittedImageRef, ImageAttachment } from '../core/attachment.js';
import type { Reasoner } from './client.js';
import type { ReasoningLog } from '../memory/reasoning.js';
import type { RejectSettings } from '../config/reject.js';
import type { ModelCapabilityProbe } from './model_capabilities.js';
import type { DebugLog } from '../memory/debug_log.js';
import type { PluginContext } from '../core/types.js';
export type AttachmentAdmission = (images: readonly ImageAttachment[]) => Promise<{
    ok: true;
    value: AdmittedImageRef[];
} | {
    ok: false;
    code: string;
    message: string;
}>;
export declare function createAttachmentAdmission(ctx: PluginContext): AttachmentAdmission;
export interface ReasonerHostDeps {
    ctx: PluginContext;
    debug: DebugLog;
    persona: PersonaSource;
    slot: ReturnType<typeof createModelSlot>;
    platformConnected: () => boolean;
    actionsAvailable?: () => boolean;
    resolveVisionModel?: () => {
        provider: string;
        model: string;
    } | undefined;
    resolveSearchModel?: () => {
        provider?: string;
        model?: string;
    } | undefined;
    resolveSearchModelMode?: () => 'follow' | 'custom';
    capabilityVersion?: () => number;
    resolveModelOverride?: () => {
        provider?: string;
        model?: string;
    } | undefined;
    resolveBrainModelOverride?: () => {
        provider?: string;
        model?: string;
    } | undefined;
    resolveLocalModel?: (selection: {
        provider?: string;
        model?: string;
    }) => boolean | undefined;
    resolveLocalIdleTimeoutMs?: () => number | undefined;
    resolveReasoningEffort?: (model: {
        provider: string;
        model: string;
    }) => string | undefined | Promise<string | undefined>;
    reasoningLog?: ReasoningLog;
    resolveRejectSettings?: () => RejectSettings;
    onReject?: (event: {
        at: string;
        source: string;
        purpose: string;
        raw: string;
    }) => void;
}
export interface ReasonerWiring {
    reasoner: Reasoner;
    gateway: InferPort;
    canRun: () => boolean;
    canRunBrain: () => boolean;
    resolveModel: () => {
        provider?: string;
        model?: string;
    } | undefined;
    resolveBrainModel: () => {
        provider?: string;
        model?: string;
        local?: boolean;
    } | undefined;
    supportsVision: () => Promise<boolean | undefined>;
    capabilities: ModelCapabilityProbe;
    resolveVisionModel?: () => {
        provider: string;
        model: string;
    } | undefined;
    admitImages: AttachmentAdmission;
    describeImage?: (bytes: Uint8Array, mime: string, name: string) => Promise<string | undefined>;
}
export declare function createReasonerFromHost(deps: ReasonerHostDeps): ReasonerWiring;
