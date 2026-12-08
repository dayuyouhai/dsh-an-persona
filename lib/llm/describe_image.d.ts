import type { AdmittedImageRef, ImageAttachment } from '../core/attachment.js';
import type { InferPort } from './gateway.js';
export declare function tidyCaption(raw: string): string | undefined;
export declare function toImageAttachment(bytes: Uint8Array, mime: string, name: string): ImageAttachment | undefined;
export declare function createImageDescriber(deps: {
    admit: (images: readonly ImageAttachment[]) => Promise<{
        ok: true;
        value: AdmittedImageRef[];
    } | {
        ok: false;
        code: string;
        message: string;
    }>;
    gateway?: InferPort;
}): ((bytes: Uint8Array, mime: string, name: string) => Promise<string | undefined>) | undefined;
