export type Attachment = {
    kind: 'image';
    mime: string;
    dataUrl: string;
    name: string;
} | {
    kind: 'text';
    mime: string;
    text: string;
    name: string;
};
export interface StoredAttachment {
    id: string;
    name: string;
    mime: string;
    bytes: number;
    kind: 'image' | 'text' | 'file';
    caption?: string;
    url?: string;
}
export interface StoredFileMeta {
    id: string;
    name: string;
    mime: string;
    bytes: number;
    caption?: string;
    learned?: unknown;
}
export declare function toStoredAttachment(meta: StoredFileMeta): StoredAttachment;
export interface IncomingMedia {
    bytes: Uint8Array;
    name: string;
    mime: string;
    context?: string;
}
export declare function attachmentUrl(id: string, prefix?: string): string;
export declare function parseStoredAttachments(raw: unknown): StoredAttachment[];
export type ImageAttachment = Extract<Attachment, {
    kind: 'image';
}>;
export interface AdmittedImageRef {
    readonly attachmentId: string;
    readonly mediaType: string;
    readonly bytes: number;
    readonly width: number;
    readonly height: number;
    readonly name?: string;
}
export type PromptAttachment = {
    kind: 'text';
    name: string;
    text: string;
} | {
    kind: 'image';
    name: string;
    ref: AdmittedImageRef;
};
export declare const MAX_ATTACHMENTS = 4;
export declare const MAX_IMAGE_BYTES: number;
export declare const MAX_TEXT_CHARS = 60000;
export declare function isTextFile(name: string, mime: string): boolean;
export declare function parseAttachments(raw: unknown, options?: {
    maxImageBytes?: number;
}): {
    ok: true;
    value: Attachment[];
} | {
    ok: false;
    reason: string;
};
export declare function toPromptAttachments(client: readonly Attachment[], admittedImages: readonly AdmittedImageRef[]): PromptAttachment[];
export declare function attachmentErrorMessage(code: string, detail?: string): string;
