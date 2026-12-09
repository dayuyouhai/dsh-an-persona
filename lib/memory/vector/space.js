import { readFileSync } from 'node:fs';
import { join } from 'node:path';
export const DEFAULT_VECTOR_MODEL = 'bge-small-zh-v1.5/q8';
export let VECTOR_DIM = 512;
export let VECTOR_MODEL = DEFAULT_VECTOR_MODEL;
export function setVectorSpace(input) {
    if (!Number.isInteger(input.dim) || input.dim <= 0 || input.dim > 8192) {
        throw new Error(`向量维度不合法：${input.dim}`);
    }
    VECTOR_DIM = input.dim;
    if (input.model !== undefined && input.model.trim() !== '')
        VECTOR_MODEL = input.model.trim();
}
export function resetVectorSpace() {
    VECTOR_DIM = 512;
    VECTOR_MODEL = DEFAULT_VECTOR_MODEL;
}
export function vectorSpaceOfDir(dir) {
    try {
        const config = JSON.parse(readFileSync(join(dir, 'config.json'), 'utf8'));
        const dim = Number(config['hidden_size']);
        if (!Number.isInteger(dim) || dim <= 0 || dim > 8192)
            return undefined;
        const raw = typeof config['_name_or_path'] === 'string' ? config['_name_or_path'].trim() : '';
        const name = raw === ''
            ? `local-${dim}`
            : raw.split(/[\\/]/u).filter((part) => part !== '').pop() ?? `local-${dim}`;
        return { dim, model: `${name}/q8` };
    }
    catch {
        return undefined;
    }
}
