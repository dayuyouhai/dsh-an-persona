import type { VectorEntry } from './index.js';
import type { VectorScope } from './store.js';
export interface AttachmentLike {
    kind: 'image' | 'text' | 'file';
    name: string;
    caption?: string;
}
export interface ChatLike {
    at: string;
    role: string;
    text: string;
    attachments?: AttachmentLike[];
}
export interface EventLike {
    id?: string;
    at: string;
    title: string;
    what: string;
    entities?: string[];
}
export interface MindLike {
    id?: string;
    text: string;
    why?: string;
}
export interface SubjectiveLike {
    key: string;
    at: string;
    value: string;
}
export interface FileLike {
    id: string;
    name: string;
    caption?: string;
    excerpt?: string;
    context?: string;
}
export declare function fileText(row: FileLike): string;
export declare function attachmentNote(attachments: AttachmentLike[] | undefined): string;
export declare function eventText(row: EventLike): string;
export declare function mindText(row: MindLike): string;
export declare function chatText(row: ChatLike): string;
export declare function subjectiveText(row: SubjectiveLike): string;
export declare function chatEntry(row: ChatLike): VectorEntry;
export declare function eventEntry(row: EventLike): VectorEntry;
export declare function mindEntry(row: MindLike): VectorEntry;
export declare function subjectiveEntry(row: SubjectiveLike): VectorEntry;
export declare function fileEntry(row: FileLike): VectorEntry;
export interface ChunkLike {
    id: string;
    text: string;
}
export interface RecordLike {
    kind: string;
    id: string;
    text: string;
}
export declare function recordEntry(row: RecordLike): VectorEntry;
export declare function chunkEntry(row: ChunkLike): VectorEntry;
export interface KnowledgeLike {
    id: string;
    title: string;
    content: string;
    insight?: string;
    idea?: string;
    usage?: string;
    tags?: string[];
    kind?: 'entry' | 'digest';
    topicId?: string;
    topicLabel?: string;
    seriesId?: string;
    seriesLabel?: string;
    domain?: string;
    sourceMissing?: boolean;
    source: {
        kind: string;
        name: string;
        url?: string;
        path?: string;
        keyword?: string;
        sources?: Array<{
            title: string;
            url: string;
        }>;
    };
}
export declare function learnText(row: KnowledgeLike): string;
export declare function learnEntry(row: KnowledgeLike): VectorEntry;
export interface VectorSources {
    chat: () => ChatLike[];
    chunk: () => ChunkLike[];
    events: () => EventLike[];
    mind: () => MindLike[];
    subjective: () => SubjectiveLike[];
    file: () => FileLike[];
    learn: () => KnowledgeLike[];
    records?: () => RecordLike[];
}
export interface ChatTail {
    sinceRid: (rid: number, limit?: number) => Array<{
        rid: number;
        entry: ChatLike;
    }>;
    maxRid: () => number;
}
export declare function asChatTail(source: object): ChatTail | undefined;
export declare function scopeEntries(scope: VectorScope, sources: VectorSources): VectorEntry[];
