import { type IncomingMedia, type PromptAttachment, type StoredAttachment } from '../core/attachment.js';
import type { AttachmentAdmission } from '../llm/reasoner.js';
import type { FileStore, StoredFile } from '../memory/attachment_files.js';
export interface IngestedMedia {
    stored: StoredAttachment;
    file: StoredFile;
    prompt?: PromptAttachment;
}
export interface PlatformMediaIngestDeps {
    files: FileStore;
    admitImages: AttachmentAdmission;
    note?: (message: string) => void;
}
export declare function createPlatformMediaIngest(deps: PlatformMediaIngestDeps): (media: IncomingMedia) => Promise<IngestedMedia | undefined>;
