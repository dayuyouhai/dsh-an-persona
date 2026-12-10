import { join, resolve } from 'node:path';
import { PACKAGE_ROOT, dshHome } from '../core/paths.js';
export const MODEL_KINDS = ['vector', 'fact'];
export function modelsRoot() {
    const override = process.env['DSH_PERSONA_MODELS'];
    if (typeof override === 'string' && override.trim() !== '')
        return resolve(override.trim());
    return join(dshHome(), 'persona-models');
}
export function modelDir() {
    return join(modelsRoot(), 'vector', 'model');
}
export function modelFile() {
    return join(modelDir(), 'model_quantized.onnx');
}
export function customDir() {
    return join(modelStateDir(), 'custom');
}
export function downloadsDir() {
    return join(modelsRoot(), '.downloads');
}
export function modelStateDir() {
    return join(modelsRoot(), '.state');
}
export function packagedVectorRoot() {
    return join(PACKAGE_ROOT, 'assets', 'vector');
}
