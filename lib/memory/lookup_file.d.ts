import { type LookupContext, type MemoryHit } from './lookup_kernel.js';
export interface FileRow {
    id: string;
    name: string;
    mime: string;
    bytes: number;
    path: string;
    at: string;
    caption?: string;
    excerpt?: string;
    context?: string;
}
export declare function renderFile(ctx: LookupContext): MemoryHit[];
