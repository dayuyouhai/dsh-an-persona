import { renderRules } from './law.js';
import { renderLaw } from '../kernel/identity/constitution.js';
export function renderCore(core) {
    return renderLaw(renderRules(core.law));
}
