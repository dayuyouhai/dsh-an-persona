import { validateOutput, } from './contract.js';
import { parseTriageIntent } from './triage_intent.js';
import { LIFE_PATCH_LIMIT, parseLifePatches } from './contract_life.js';
const COT_FIELDS = ['reasoning', 'thinking', 'reasoning_content', 'thought'];
export function parseAction(raw, nowMs) {
    const root = typeof raw === 'object' && raw !== null ? raw : {};
    const sawReasoning = COT_FIELDS.some((field) => field in root);
    const validation = validateOutput(raw, nowMs);
    if (!validation.ok)
        return { ok: false, error: validation.error };
    const output = validation.output;
    const parsed = {
        kind: output.action,
        messages: output.messages,
        sawReasoning,
    };
    if (output.why !== undefined)
        parsed.why = output.why;
    if (output.experience !== undefined)
        parsed.experience = output.experience;
    if (output.mind !== undefined)
        parsed.mind = output.mind;
    if (output.mark !== undefined)
        parsed.mark = output.mark;
    if (output.speakable !== undefined)
        parsed.speakable = output.speakable;
    if (output.claim !== undefined)
        parsed.claim = output.claim;
    if (output.identity !== undefined)
        parsed.identity = output.identity;
    if (output.lookup !== undefined)
        parsed.lookup = output.lookup;
    if (output.learn !== undefined)
        parsed.learn = output.learn;
    const triage = parseTriageIntent(root['triage'], nowMs);
    if (triage !== undefined)
        parsed.triage = triage;
    const life = parseLifePatches(root['life'], LIFE_PATCH_LIMIT);
    if (life !== undefined)
        parsed.life = life;
    if (output.call !== undefined)
        parsed.call = output.call;
    if (output.settle !== undefined)
        parsed.settle = output.settle;
    if (output.confirm !== undefined)
        parsed.confirm = output.confirm;
    if (output.ask !== undefined)
        parsed.ask = output.ask;
    if (output.remind !== undefined)
        parsed.remind = output.remind;
    if (output.commitment !== undefined)
        parsed.commitment = output.commitment;
    if (output.used !== undefined)
        parsed.used = output.used;
    return { ok: true, parsed };
}
