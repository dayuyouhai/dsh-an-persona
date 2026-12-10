import { join, resolve } from 'node:path';
import { PACKAGE_ROOT } from '../core/paths.js';
export const MODEL_KINDS = ['vector', 'fact'];
export function vectorRoot() {
    const override = process.env['DSH_PERSONA_MODELS'];
    if (typeof override === 'string' && override.trim() !== '')
        return resolve(override.trim());
    return join(PACKAGE_ROOT, 'assets', 'vector');
}
export function modelDir() {
    return join(vectorRoot(), 'model');
}
export function modelFile() {
    return join(modelDir(), 'model_quantized.onnx');
}
export function customDir() {
    return join(vectorRoot(), '.state', 'custom');
}
export function downloadsDir() {
    return join(vectorRoot(), '.downloads');
}
export function modelStateDir() {
    return join(vectorRoot(), '.state');
}
