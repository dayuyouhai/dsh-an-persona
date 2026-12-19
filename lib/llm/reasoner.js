import { createDshReasoner } from './client.js';
import { createGuardedLlm } from './guard.js';
import { createRuleReasoner } from './stub.js';
import { createInferGateway } from './gateway.js';
import { createModelSlot } from './slot.js';
import { attachmentErrorMessage } from '../core/attachment.js';
import { createImageDescriber } from './describe_image.js';
import { createModelCapabilityProbe } from './model_capabilities.js';
function admittedImageRef(value) {
    if (typeof value !== 'object' || value === null)
        return undefined;
    const block = value;
    if (block['type'] !== 'image')
        return undefined;
    const ref = block['attachment'];
    if (typeof ref !== 'object' || ref === null)
        return undefined;
    const row = ref;
    if (typeof row['attachmentId'] !== 'string' ||
        typeof row['mediaType'] !== 'string' ||
        typeof row['bytes'] !== 'number' ||
        typeof row['width'] !== 'number' ||
        typeof row['height'] !== 'number')
        return undefined;
    return ref;
}
export function createAttachmentAdmission(ctx) {
    const service = ctx.get('attachments');
    return async (images) => {
        if (typeof service?.admitPromptContent !== 'function') {
            return { ok: false, code: 'attachment-unavailable', message: attachmentErrorMessage('attachment-unavailable') };
        }
        const content = images.map((image) => ({
            type: 'image',
            data: image.dataUrl.slice(image.dataUrl.indexOf(',') + 1),
            mediaType: image.mime,
            name: image.name,
        }));
        try {
            const admitted = await service.admitPromptContent(content);
            const refs = [];
            for (const part of admitted) {
                const ref = admittedImageRef(part);
                if (ref === undefined) {
                    return { ok: false, code: 'bad-attachment-ref', message: '宿主返回的图片引用读不出来，请稍后再试。' };
                }
                refs.push(ref);
            }
            if (refs.length !== images.length) {
                return { ok: false, code: 'bad-attachment-count', message: '宿主准入的图片数量和发送的不一致，请重新发一次。' };
            }
            return { ok: true, value: refs };
        }
        catch (error) {
            const code = typeof error?.code === 'string'
                ? error.code
                : 'attachment-failed';
            return {
                ok: false,
                code,
                message: attachmentErrorMessage(code, error instanceof Error ? error.message : String(error)),
            };
        }
    };
}
export function createReasonerFromHost(deps) {
    const llm = deps.ctx.get('llm');
    const guardedLlm = llm === undefined ? undefined : createGuardedLlm(llm);
    const model = deps.ctx.get('agentDefaultModel');
    const markLocal = (selection) => {
        if (selection === undefined)
            return undefined;
        return deps.resolveLocalModel?.(selection) === true ? { ...selection, local: true } : selection;
    };
    const resolveModel = () => {
        const locked = deps.resolveModelOverride?.();
        const chosen = locked !== undefined
            ? locked
            : (() => {
                try {
                    return model?.currentSelection?.();
                }
                catch {
                    return undefined;
                }
            })();
        if (chosen === undefined)
            return undefined;
        return markLocal(chosen);
    };
    const hasStream = typeof llm?.stream === 'function';
    const canRun = () => hasStream && resolveModel() !== undefined;
    const resolveBrainModel = () => {
        const brain = deps.resolveBrainModelOverride?.();
        if (brain === undefined)
            return resolveModel();
        return markLocal(brain);
    };
    const canRunBrain = () => hasStream && resolveBrainModel() !== undefined;
    const capabilities = createModelCapabilityProbe(llm, resolveModel, deps.capabilityVersion);
    const supportsVision = () => capabilities.supportsImage();
    const gateway = createInferGateway({
        ...(guardedLlm === undefined ? {} : { llm: guardedLlm }),
        persona: deps.persona,
        slot: deps.slot,
        models: {
            chat: resolveModel,
            brain: resolveBrainModel,
            search: () => markLocal(deps.resolveSearchModel?.()),
            ...(deps.resolveSearchModelMode === undefined ? {} : { searchMode: deps.resolveSearchModelMode }),
            vision: () => markLocal(deps.resolveVisionModel?.()),
        },
        ...(deps.resolveReasoningEffort === undefined ? {} : { resolveReasoningEffort: deps.resolveReasoningEffort }),
        ...(deps.resolveLocalIdleTimeoutMs === undefined ? {} : { resolveLocalIdleTimeoutMs: deps.resolveLocalIdleTimeoutMs }),
    });
    const reasoner = hasStream && guardedLlm !== undefined
        ? createDshReasoner({
            gateway,
            platformConnected: deps.platformConnected,
            ...(deps.actionsAvailable === undefined ? {} : { actionsAvailable: deps.actionsAvailable }),
            ...(deps.resolveRejectSettings === undefined ? {} : { resolveRejectSettings: deps.resolveRejectSettings }),
            ...(deps.onReject === undefined ? {} : { onReject: deps.onReject }),
            onExchange: (exchange, input) => {
                deps.debug.write({
                    at: new Date().toISOString(),
                    kind: 'turn',
                    trigger: input.trigger,
                    ...(input.scope === undefined ? {} : { scope: input.scope }),
                    input: input.text,
                    history: input.history?.length ?? 0,
                    recalled: input.evidence?.items.length ?? 0,
                    system: exchange.system,
                    sent: exchange.user,
                    raw: exchange.raw,
                    reasoning: exchange.reasoning,
                    reasoningChars: exchange.reasoning.length,
                    model: exchange.model,
                });
                deps.reasoningLog?.record({
                    text: exchange.reasoning,
                    said: input.text,
                    trigger: input.trigger,
                    turnId: input.turnId,
                    scope: input.scope,
                });
            },
            fallback: createRuleReasoner(),
        })
        : createRuleReasoner();
    return {
        reasoner,
        gateway,
        canRun,
        canRunBrain,
        resolveModel,
        resolveBrainModel,
        supportsVision,
        capabilities,
        admitImages: createAttachmentAdmission(deps.ctx),
        describeImage: createImageDescriber({
            admit: createAttachmentAdmission(deps.ctx),
            gateway,
        }),
    };
}
