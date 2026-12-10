import { type StoredAttachment } from '../../core/attachment.js';
import type { ChatAnchor } from '../../memory/lookup_kernel.js';
import type { RecordsDb } from '../../memory/db/store.js';
export interface ChatEntry {
    id: string;
    at: string;
    role: 'user' | 'persona';
    text: string;
    src?: 'wake';
    source?: string;
    targets?: string[];
    attachments?: StoredAttachment[];
    why?: string;
    unsent?: string;
}
export interface ChatPage {
    messages: ChatEntry[];
    hasMore: boolean;
}
export interface ChatLog {
    append(role: ChatEntry['role'], text: string, why?: string, attachments?: StoredAttachment[], src?: ChatEntry['src'], source?: string, targets?: string[], unsent?: string): ChatEntry | undefined;
    page(options: {
        before?: string;
        after?: string;
        limit: number;
    }): ChatPage;
    all(): ChatEntry[];
    recent(limit: number): ChatEntry[];
    range(since?: string, until?: string, limit?: number): ChatEntry[];
    search(query: string, options?: {
        since?: string;
        until?: string;
        limit?: number;
        order?: 'relevance' | 'oldest' | 'recent';
    }): ChatEntry[];
    around(anchor: ChatAnchor, before: number, after: number): ChatEntry[];
    byId(id: string): ChatEntry | undefined;
    byKeys(keys: string[]): ChatEntry[];
    hasUserAfter(at: string): boolean;
    lastUserAt(before?: string): string | undefined;
    firstAt(): string | undefined;
    hasContent(): boolean;
    sinceRid(rid: number, limit?: number): Array<{
        rid: number;
        entry: ChatEntry;
    }>;
    maxRid(): number;
    writeFailures(): number;
}
export interface ChatLogOptions {
    now?: () => Date;
    scope?: string;
    onAppend?: (entry: ChatEntry) => void;
}
export declare function createChatLog(db: RecordsDb | undefined, options?: ChatLogOptions): ChatLog;
