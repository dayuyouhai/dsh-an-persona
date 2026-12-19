import { LEARN_ERROR } from '../core/learn.js';
import { buildLearnPrompt } from './learn_prompt.js';
import { block } from '../llm/prompt_blocks.js';
import { parseDistilled } from './learn_parse.js';
export async function distillMaterial(infer, scope, material, onTrace, context, model, options) {
    const prompt = buildLearnPrompt(material, context);
    const startedAt = Date.now();
    let traced = false;
    const emitTrace = (trace) => {
        if (traced)
            return;
        traced = true;
        try {
            onTrace?.({ material: material.name, ms: Date.now() - startedAt, ...trace });
        }
        catch {
        }
    };
    let result;
    try {
        result = await infer.run({
            purpose: 'learn',
            scope,
            systemBlocks: [block('learn.system', prompt.system)],
            blocks: prompt.blocks,
            temperature: 0.2,
            ...(model === undefined ? {} : { model }),
        });
    }
    catch (error) {
        emitTrace({ system: prompt.system, user: '', raw: '', reasoning: '' });
        return {
            kind: 'error',
            code: LEARN_ERROR.noModel,
            message: `蒸馏调用失败：${error instanceof Error ? error.message : String(error)}`,
        };
    }
    if (!result.ok) {
        emitTrace({ system: result.system, user: result.user, raw: '', reasoning: '' });
        if (result.reason === 'no-model') {
            return { kind: 'error', code: LEARN_ERROR.noModel, message: '没有可用的模型' };
        }
        return { kind: 'error', code: LEARN_ERROR.busy, message: '模型队列已满，本次未学成' };
    }
    emitTrace({
        system: result.system,
        user: result.user,
        raw: result.text,
        reasoning: result.reasoning,
        ...(result.model === '' ? {} : { model: result.model }),
    });
    const parsed = parseDistilled(result.text, options);
    if (parsed.kind === 'bad') {
        return {
            kind: 'error',
            code: parsed.code === 'unsupported-claim' ? LEARN_ERROR.unsupportedClaim : LEARN_ERROR.unparseable,
            message: parsed.message,
            raw: result.text,
        };
    }
    return { ...parsed, raw: result.text, ...(result.model === '' ? {} : { model: result.model }) };
}
