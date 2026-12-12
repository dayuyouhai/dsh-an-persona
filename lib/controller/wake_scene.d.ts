import type { SharePage } from './share_page.js';
export declare function buildImagineScene(seeds: {
    a: string;
    b?: string;
}, mode: 'think' | 'show'): string[];
export declare function pickLastScene(messages: ReadonlyArray<{
    role: string;
    text: string;
    at?: string;
    src?: 'wake';
}>): {
    his?: string;
    mine?: string;
    at?: string;
} | undefined;
export declare function buildSharePageScene(page: SharePage, now: number): string[];
