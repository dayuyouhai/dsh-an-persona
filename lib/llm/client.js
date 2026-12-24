import { validateOutput } from './contract.js';
import { REJECT_DEFAULTS } from '../config/reject.js';
import { createMessageScanner } from './stream_messages.js';
import { createRuleReasoner } from './stub.js';
import { assembleSystemBlocks } from './prompt.js';
import { buildMessages, situationSections } from './messages.js';
import { buildRepairRequest, buildRejectMessages, extractJson, parseRepairedSpeech, splitSpeechParagraphs } from './output_repair.js';
import { audienceOf, OWNER_SCOPE } from '../core/scope.js';
import { block } from './prompt_blocks.js';
const CONTROL_WORDS = new Set([
    'silent',
    'speak',
    'lookup',
    'true',
    'false',
    'null',
    'undefined',
    'nan',
]);
function isBareControlWord(said) {
    return CONTROL_WORDS.has(said.trim().toLowerCase());
}
function isSalvageableSpeech(said) {
    return said !== '' && !isBareControlWord(said) && !said.startsWith('{') && !said.startsWith('[') && !said.startsWith('<');
}
function parseContract(text) {
    const parsed = validateOutput(extractJson(text));
    return parsed.ok ? parsed.output : undefined;
}
function exchangeOf(result) {
    return { system: result.system, user: result.user, raw: result.text, reasoning: result.reasoning, model: result.model };
}
export function createDshReasoner(options) {
    const fallback = options.fallback ?? createRuleReasoner();
    let lastProblem = '';
    let lastExchange;
    const run = async (input, onMessage) => {
        const streamed = [];
        const degrade = async () => {
            if (streamed.length > 0)
                return { action: 'speak', messages: [...streamed] };
            return { action: 'silent', messages: [] };
        };
        const purpose = input.triage === true ? 'triage' : 'chat';
        const scope = input.scope ?? OWNER_SCOPE;
        const sections = situationSections(input, audienceOf(scope));
        const trace = [...sections.trace];
        const wire = buildMessages(input, sections.lines, trace);
        const systemBlocks = assembleSystemBlocks({
            platformConnected: options.platformConnected?.() ?? false,
            actions: options.actionsAvailable?.() ?? false,
            triage: input.triage === true,
            share: input.momentSources !== undefined,
            search: input.search === true,
        });
        const scanner = onMessage === undefined ? undefined : createMessageScanner();
        const consume = (text) => {
            if (scanner === undefined || onMessage === undefined)
                return;
            for (const message of scanner.push(text)) {
                const delivered = onMessage(message, streamed.length);
                if (delivered !== false)
                    streamed.push(message);
            }
        };
        const call = (where) => options.gateway.run(where);
        try {
            const first = await call({
                purpose,
                scope,
                systemBlocks,
                wire: { id: 'chat.wire', messages: wire, trace },
                ...(onMessage === undefined ? {} : { onDelta: consume }),
            });
            if (!first.ok) {
                if (first.reason === 'no-model') {
                    lastProblem = 'no-model';
                    return fallback.infer(input);
                }
                lastProblem = `slot-${first.reason}`;
                return degrade();
            }
            lastExchange = exchangeOf(first);
            let current = first;
            let parsed = parseContract(current.text);
            let text = current.text;
            const reasoning = current.reasoning;
            const reasoningChars = current.reasoningChars;
            let rejects = 0;
            let lastRejectMessages;
            const policy = options.resolveRejectSettings?.() ?? REJECT_DEFAULTS;
            if (policy.enabled && parsed === undefined && streamed.length === 0 && current.stop === undefined) {
                const purposeLabel = input.triage === true ? 'triage' : (input.trigger ?? 'chat');
                while (parsed === undefined && rejects < policy.retries && current.stop === undefined) {
                    rejects += 1;
                    lastRejectMessages = buildRejectMessages(wire, current.text);
                    options.onReject?.({ at: new Date().toISOString(), source: current.model, purpose: purposeLabel, raw: current.text });
                    const retry = await call({
                        purpose,
                        scope,
                        systemBlocks,
                        wire: { id: 'chat.wire', messages: lastRejectMessages, trace },
                    });
                    if (!retry.ok)
                        break;
                    current = retry;
                    lastExchange = exchangeOf(retry);
                    parsed = parseContract(current.text);
                    text = current.text;
                }
            }
            if (!policy.enabled && parsed === undefined) {
                const salvage = text.trim();
                if (streamed.length === 0 && current.stop === undefined && isSalvageableSpeech(salvage)) {
                    const repair = buildRepairRequest(salvage);
                    const fixed = await call({
                        purpose: 'repair',
                        scope,
                        systemBlocks: [block('repair.system', repair.system)],
                        blocks: repair.blocks,
                    });
                    if (fixed.ok) {
                        const repaired = parseRepairedSpeech(salvage, fixed.text);
                        if (repaired !== undefined) {
                            repaired.forEach((line, index) => {
                                const delivered = onMessage?.(line, index);
                                if (delivered !== false)
                                    streamed.push(line);
                            });
                            parsed = { action: 'speak', messages: repaired };
                            text = fixed.text;
                            lastExchange = exchangeOf(fixed);
                        }
                    }
                }
            }
            if (lastExchange !== undefined) {
                lastExchange.raw = text;
                lastExchange.reasoning = reasoning;
                options.onExchange?.(lastExchange, input);
            }
            if (parsed === undefined) {
                const said = text.trim();
                lastProblem = current.stop !== undefined
                    ? `timeout-${current.stop}:reasoning=${reasoningChars},text=${said.length}`
                    : said === ''
                        ? `empty-text:reasoning=${reasoningChars}`
                        : policy.enabled
                            ? `json-rejected:${rejects}:${said.slice(0, 120)}`
                            : `json-unparsable:${said.slice(0, 120)}`;
                if (!policy.enabled && isSalvageableSpeech(said) && streamed.length === 0) {
                    const paragraphs = splitSpeechParagraphs(said);
                    paragraphs.forEach((line, index) => {
                        const delivered = onMessage?.(line, index);
                        if (delivered !== false)
                            streamed.push(line);
                    });
                    lastProblem = '';
                    return { action: 'speak', messages: paragraphs };
                }
                return degrade();
            }
            lastProblem = '';
            return parsed;
        }
        catch (error) {
            lastProblem = `stream-threw:${error instanceof Error ? error.message : String(error)}`;
            return degrade();
        }
    };
    return {
        implementation: 'dsh-llm',
        infer: (input) => run(input),
        inferStream: (input, onMessage) => run(input, onMessage),
        problem: () => (lastProblem === '' ? undefined : lastProblem),
        last: () => lastExchange,
    };
}
