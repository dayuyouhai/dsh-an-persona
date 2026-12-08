import type { HttpResponseLike } from '../../core/types.js';
import type { PersonaApiDeps } from './api_contract.js';
export interface FolderPickerCommand {
    command: string;
    args: string[];
}
export declare function folderPickerCommands(platform: NodeJS.Platform, title?: string): FolderPickerCommand[];
export interface PickerRunResult {
    code: number | null;
    stdout: string;
    missing?: boolean;
    timedOut?: boolean;
}
export type PickerRunner = (command: FolderPickerCommand, timeoutMs: number) => Promise<PickerRunResult>;
export type PickFolderReason = 'cancelled' | 'busy' | 'unavailable' | 'timeout' | 'failed';
export interface PickFolderResult {
    dir?: string;
    reason?: PickFolderReason;
}
export interface PickFolderDeps {
    platform?: NodeJS.Platform;
    title?: string;
    timeoutMs?: number;
    run?: PickerRunner;
}
export declare function handlePickDir(res: HttpResponseLike, deps: PersonaApiDeps, title?: string): Promise<void>;
export declare function pickFolder(deps?: PickFolderDeps): Promise<PickFolderResult>;
