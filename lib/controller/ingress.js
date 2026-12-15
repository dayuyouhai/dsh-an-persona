import { normalizeScope, OWNER_SCOPE, platformOfScope, scopeOf } from '../core/scope.js';
import { createLane, toLaneReply } from './lane.js';
import { MAX_ATTACHMENTS } from '../core/attachment.js';
const MAX_LANES = 32;
export function createIngress(deps) {
    const lanes = new Map();
    const denied = new Set();
    const noteDenied = (scope) => {
        if (denied.has(scope) || denied.size >= 50)
            return;
        denied.add(scope);
        deps.note(`ingress:denied:${scope}`);
    };
    const route = (scope) => {
        const resolved = deps.resolveScope?.(scope) ?? scope;
        const checked = normalizeScope(resolved);
        return checked.ok ? checked.scope : scope;
    };
    const laneOf = (scope) => {
        const existing = lanes.get(scope);
        if (existing !== undefined)
            return existing;
        if (lanes.size >= MAX_LANES)
            return undefined;
        try {
            const lane = createLane(scope, deps.laneDeps(scope), deps.laneOptions?.(scope));
            lanes.set(scope, lane);
            return lane;
        }
        catch (error) {
            deps.note(`ingress:lane:${scope}:${error instanceof Error ? error.message : String(error)}`);
            return undefined;
        }
    };
    return {
        async feed(input) {
            const checked = normalizeScope(input.scope);
            if (!checked.ok) {
                throw new Error(`scope 不合法（${checked.reason}）：${String(input.scope)}`);
            }
            const source = platformOfScope(checked.scope);
            const scope = route(checked.scope);
            if (checked.scope !== OWNER_SCOPE && input.admitted !== true && scope !== OWNER_SCOPE) {
                noteDenied(checked.scope);
                return { planKind: 'silent', segments: [], gatingRule: 'silent', reason: 'not-admitted', skipped: true };
            }
            if (scope === OWNER_SCOPE)
                deps.markActive?.(checked.scope);
            const typedText = typeof input.text === 'string' ? input.text.trim() : '';
            const media = Array.isArray(input.media) ? input.media.slice(0, MAX_ATTACHMENTS) : [];
            if (typedText === '' && media.length === 0 && (input.attachments?.length ?? 0) === 0) {
                return { planKind: 'silent', segments: [], gatingRule: 'silent', reason: 'empty-text' };
            }
            const lane = laneOf(scope);
            if (lane === undefined) {
                return { planKind: 'silent', segments: [], gatingRule: 'silent', reason: 'lane-capacity' };
            }
            const ingested = [];
            if (media.length > 0 && deps.ingestMedia !== undefined) {
                for (const item of media) {
                    try {
                        const one = await deps.ingestMedia(item);
                        if (one !== undefined)
                            ingested.push(one);
                    }
                    catch (error) {
                        deps.note(`ingress:media:${error instanceof Error ? error.message : String(error)}`);
                    }
                }
            }
            const stored = ingested.map((item) => item.stored);
            const files = ingested.map((item) => item.file);
            const attachments = [...(input.attachments ?? [])];
            for (const item of ingested)
                if (item.prompt !== undefined)
                    attachments.push(item.prompt);
            const hasImage = ingested.some((item) => item.stored.kind === 'image');
            const seesImage = ingested.some((item) => item.prompt?.kind === 'image');
            const placeholder = media.length > 0 && ingested.length === 0
                ? '（他发来了附件，但读取失败了，请如实告诉他）'
                : hasImage && !seesImage
                    ? '（他发来了一张图片，但图片没能交给模型，请如实告诉他）'
                    : '（他发来了附件，看看是什么）';
            const text = typedText === '' ? placeholder : typedText;
            const streamed = [];
            const chatIds = [];
            const push = (message, index) => {
                streamed.push(message);
                const id = deps.record(scope, 'persona', message, source);
                if (id !== undefined && id !== '')
                    chatIds.push(id);
                input.onSegment?.(message, index);
            };
            const result = await lane.feed({
                text,
                mentions: input.mentions ?? true,
                deferCommit: true,
                ...(source === undefined ? {} : { from: source }),
                ...(attachments.length === 0 ? {} : { attachments }),
                ...(files.length === 0 ? {} : { files }),
                record: () => {
                    const id = deps.record(scope, 'user', text, source, stored.length === 0 ? undefined : stored);
                    if (id !== undefined && id !== '')
                        chatIds.push(id);
                },
            }, { onMessage: (message, index) => push(message, index) });
            if (result.plan.kind === 'speak') {
                const tail = result.plan.segments.slice(streamed.length);
                for (const message of tail)
                    push(message, streamed.length);
            }
            result.commitTurn?.(chatIds);
            try {
                deps.afterTurn?.(scope);
            }
            catch (error) {
                deps.note(`ingress:after-turn:${error instanceof Error ? error.message : String(error)}`);
            }
            return toLaneReply(result);
        },
        lanes() {
            return [...lanes.entries()].map(([scope, lane]) => ({ scope, pending: lane.gate.pending() }));
        },
        pending(scope) {
            return lanes.get(route(scopeOf(scope)))?.gate.pending() ?? 0;
        },
    };
}
