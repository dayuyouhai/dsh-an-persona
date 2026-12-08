import { type JsonFile } from '../core/json_file.js';
import { type SettingsStore } from '../core/settings.js';
export declare function createSettingsStore(dataDir: string, onProblem?: (message: string) => void, json?: JsonFile): SettingsStore;
