import type { SettingsStore } from '../../core/settings.js';
import type { PromptAdmin, PromptShape } from '../contracts/prompt.js';
export declare const LOCKED_PROMPT_IDS: readonly string[];
export declare function createPromptAdmin(store: SettingsStore, blocks: readonly PromptShape[]): PromptAdmin;
