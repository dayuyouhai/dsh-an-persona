import { type PromptAttachment } from '../core/attachment.js';
import type { AttachmentAdmission } from '../llm/reasoner.js';
export interface AttachmentPickupDeps {
    files: {
        read(id: string): Promise<Uint8Array | undefined>;
    };
    admit: AttachmentAdmission;
    enabled: () => boolean;
}
export interface AttachmentPickupRuntime {
    files: AttachmentPickupDeps['files'];
    llm: {
        admitImages: AttachmentPickupDeps['admit'];
    };
    vision: {
        current: () => {
            send: {
                fetchOriginal: boolean;
            };
        };
    };
}
export declare function createAttachmentPickupFromRuntime(runtime: AttachmentPickupRuntime): (rows: readonly {
    id: string;
    name: string;
    mime: string;
}[]) => Promise<PromptAttachment[]>;
export declare function createAttachmentPickup(deps: AttachmentPickupDeps): (rows: readonly {
    id: string;
    name: string;
    mime: string;
}[]) => Promise<PromptAttachment[]>;
