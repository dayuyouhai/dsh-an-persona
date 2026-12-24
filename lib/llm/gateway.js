import { createIdleDeadline, DEFAULT_MAX_WAIT_MS } from '../core/idle_deadline.js';
import { audienceOf, OWNER_SCOPE } from '../core/scope.js';
import { idleTimeoutForModel, thinkingBudgetForModel } from './model_timeout.js';
import { targetBucketOf } from './concurrency.js';
import { block } from './prompt_blocks.js';
import { compilePrompt } from './prompt_compiler.js';
import { INFER_PURPOSES, purposeOf } from './purposes.js';
import { composeSignal, InferUnavailableError } from './slot.js';
import { currentRunSignal, throwIfAborted } from '../core/run_signal.js';
const RECENT_LIMIT = 50;
function hasImage(messages) {
    return messages.some((message) => message.content.some((part) => part.type === 'image'));
}
function targetOf(deps, spec, images, override) {
    const role = override ?? spec.model;
    if (role === 'vision')
        return deps.models.vision() ?? deps.models.chat();
    if (role === 'search') {
        const selected = deps.models.search();
        if (selected !== undefined)
            return selected;
        return deps.models.searchMode?.() === 'custom' ? undefined : deps.models.chat();
    }
    if (role === 'brain')
        return deps.models.brain();
    if (images)
        return deps.models.vision() ?? deps.models.chat();
    return deps.models.chat();
}
export function createInferGateway(deps) {
    const recent = [];
    const snapshots = [];
    const byPurpose = {};
    let calls = 0;
    let lastAt = null;
    const remember = (entry) => {
        recent.push(entry);
        if (recent.length > RECENT_LIMIT)
            recent.shift();
        calls += 1;
        lastAt = entry.at;
        const row = byPurpose[entry.purpose] ?? { calls: 0, failures: 0, lastMs: 0 };
        row.calls += 1;
        if (!entry.ok)
            row.failures += 1;
        row.lastMs = entry.ms;
        byPurpose[entry.purpose] = row;
    };
    const fail = (reason, system, user, started, trace) => ({
        ok: false, reason, system, user, model: '', ms: Date.now() - started, blocks: trace,
    });
    return {
        available: (purpose) => {
            if (deps.llm === undefined)
                return false;
            const model = targetOf(deps, purposeOf(purpose), false);
            return typeof model?.provider === 'string' && typeof model.model === 'string';
        },
        recent: (limit = 20) => recent.slice(-Math.max(1, limit)),
        prompts: (limit = 10) => snapshots.slice(-Math.max(1, limit)),
        stats: () => ({ calls, lastAt, byPurpose: { ...byPurpose }, slot: deps.slot.snapshot() }),
        async run(request) {
            const started = Date.now();
            const spec = purposeOf(request.purpose);
            const scope = request.scope ?? OWNER_SCOPE;
            const audience = audienceOf(scope);
            const self = spec.kind === 'reason'
                ? deps.persona.self(scope, spec.known)
                : { text: '', knownChars: 0 };
            if (!Array.isArray(request.systemBlocks)) {
                throw new Error('InferRequest.systemBlocks 必填：system 必须由已注册段组成');
            }
            const systemBlocks = [...request.systemBlocks];
            if (self.text !== '')
                systemBlocks.unshift(block('persona.self', self.text));
            const userBlocks = request.wire === undefined ? [...(request.blocks ?? [])] : undefined;
            if (userBlocks !== undefined && spec.kind === 'reason' && spec.now) {
                const now = deps.persona.now(scope, request.inner);
                userBlocks.unshift(block('self.now', now));
            }
            const compiled = compilePrompt({
                purpose: spec.id,
                audience,
                systemBlocks,
                ...(userBlocks === undefined ? {} : { userBlocks }),
                ...(request.wire === undefined ? {} : { wire: request.wire }),
            });
            const system = compiled.system;
            const messages = compiled.messages;
            const trace = [...compiled.trace];
            if (self.knownChars > 0) {
                const marker = {
                    id: 'person.known', name: '人物卡·固定', slot: 'system', chars: self.knownChars,
                };
                if (self.text !== '')
                    trace.splice(1, 0, marker);
                else
                    trace.unshift(marker);
            }
            const user = compiled.user;
            const snapshotAt = new Date().toISOString();
            snapshots.push({
                at: snapshotAt,
                purpose: spec.id,
                name: spec.name,
                system,
                user,
                blocks: compiled.rendered.map((item) => ({
                    id: item.id,
                    name: item.name,
                    slot: item.slot,
                    text: item.text,
                    chars: item.chars,
                    ...(item.denied === true ? { denied: true } : {}),
                    ...(item.over === true ? { over: true } : {}),
                })),
            });
            if (snapshots.length > RECENT_LIMIT)
                snapshots.shift();
            const model = targetOf(deps, spec, hasImage(messages), request.model);
            if (deps.llm === undefined ||
                model === undefined ||
                typeof model.provider !== 'string' ||
                typeof model.model !== 'string') {
                remember({
                    at: new Date().toISOString(), purpose: spec.id, name: spec.name, ok: false,
                    reason: 'no-model', model: '', ms: Date.now() - started, chars: user.length, blocks: trace,
                });
                return fail('no-model', system, user, started, trace);
            }
            const label = `${model.provider}/${model.model}`;
            const bucket = targetBucketOf(model);
            const quick = spec.timeout === 'quick';
            let front = request.front === true;
            for (;;) {
                let hold;
                try {
                    hold = await deps.slot.enter({ ...bucket, lane: spec.lane, ...(front ? { front: true } : {}) }, currentRunSignal());
                }
                catch (error) {
                    if (error instanceof InferUnavailableError) {
                        remember({
                            at: new Date().toISOString(), purpose: spec.id, name: spec.name, ok: false,
                            reason: error.reason, model: '', ms: Date.now() - started, chars: user.length, blocks: trace,
                        });
                        return fail(error.reason, system, user, started, trace);
                    }
                    throw error;
                }
                front = false;
                const deadline = createIdleDeadline(deps.idleTimeoutMs ?? idleTimeoutForModel(model, deps.resolveLocalIdleTimeoutMs?.()), deps.maxWaitMs ?? (quick ? 120_000 : DEFAULT_MAX_WAIT_MS), deps.thinkingBudgetMs ?? thinkingBudgetForModel(model, quick));
                const signal = composeSignal(deadline.signal, composeSignal(hold.signal, composeSignal(request.signal, currentRunSignal()))) ?? deadline.signal;
                let text = '';
                let chain = '';
                let chainChars = 0;
                try {
                    const effort = (await deps.resolveReasoningEffort?.({ provider: model.provider, model: model.model })) ?? '';
                    throwIfAborted(signal);
                    const stream = deps.llm.stream({
                        provider: model.provider,
                        model: model.model,
                        messages,
                        system,
                        tools: [],
                        temperature: request.temperature ?? 0.7,
                        ...(request.maxTokens === undefined ? {} : { maxTokens: request.maxTokens }),
                        ...(effort === '' ? {} : { reasoningEffort: effort }),
                        purpose: spec.guard,
                        ...(request.evidence === undefined ? {} : { evidence: request.evidence }),
                        onChunk: () => deadline.touch(),
                        signal,
                    });
                    const aborted = new Promise((resolve) => {
                        if (signal.aborted) {
                            resolve();
                            return;
                        }
                        signal.addEventListener('abort', () => resolve(), { once: true });
                    });
                    const consume = async () => {
                        for await (const raw of stream) {
                            const chunk = raw;
                            if (chunk.type === 'reasoning-delta' && typeof chunk.text === 'string') {
                                deadline.touch();
                                chainChars += chunk.text.length;
                                chain += chunk.text;
                                continue;
                            }
                            if (chunk.type !== 'text-delta' || typeof chunk.text !== 'string')
                                continue;
                            deadline.touch();
                            deadline.noteText();
                            text += chunk.text;
                            request.onDelta?.(chunk.text);
                        }
                    };
                    let failure;
                    const reading = consume().catch((error) => { failure = error; });
                    await Promise.race([reading, aborted]);
                    if (failure !== undefined && deadline.reason() === undefined)
                        throw failure;
                    if (deadline.reason() !== undefined) {
                        try {
                            void Promise.resolve(stream.return?.()).catch(() => { });
                        }
                        catch {
                        }
                    }
                    else {
                        throwIfAborted(signal);
                    }
                }
                catch (error) {
                    const externallyAborted = request.signal?.aborted === true || currentRunSignal()?.aborted === true;
                    if (hold.preempted() && request.onDelta === undefined && !externallyAborted) {
                        deadline.dispose();
                        hold.release();
                        front = true;
                        continue;
                    }
                    if (deadline.reason() === undefined) {
                        deadline.dispose();
                        hold.release();
                        throw error;
                    }
                }
                const stop = deadline.reason();
                deadline.dispose();
                hold.release();
                const ms = Date.now() - started;
                remember({
                    at: new Date().toISOString(), purpose: spec.id, name: spec.name, ok: true,
                    model: label, ms, chars: user.length, blocks: trace,
                });
                return {
                    ok: true, text, reasoning: chain, reasoningChars: chainChars,
                    ...(stop === undefined ? {} : { stop }),
                    system, user, model: label, ms, blocks: trace,
                };
            }
        },
    };
}
export { INFER_PURPOSES };
