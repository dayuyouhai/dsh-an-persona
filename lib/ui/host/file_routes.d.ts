import { toStoredAttachment, type PromptAttachment, type StoredAttachment } from '../../core/attachment.js';
export { toStoredAttachment };
import type { FileStore } from '../../memory/attachment_files.js';
import type { HostAdmit, HttpRequestLike, HttpResponseLike } from '../../core/types.js';
export interface FileRouteDeps {
    files: FileStore;
    hostAdmit?: HostAdmit;
    openPath: (path: string) => boolean;
    describe?: (bytes: Uint8Array, mime: string, name: string) => Promise<string | undefined>;
}
export declare function handleFiles(req: HttpRequestLike, res: HttpResponseLike, deps: FileRouteDeps): Promise<boolean>;
export declare function resolveStored(files: FileStore, raw: unknown): StoredAttachment[];
export declare function expandTextAttachments(files: FileStore, stored: readonly StoredAttachment[], prompt: readonly PromptAttachment[]): Promise<PromptAttachment[]>;
