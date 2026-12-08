import type { InferPort } from '../llm/gateway.js';
export interface LocalPickItem {
    name: string;
    focus: string;
}
export declare function parseLocalPicks(raw: string, names: string[], fallbackFocus: string | undefined): LocalPickItem[];
export declare function pickLocalFiles(infer: InferPort, folder: string, names: string[], recentLearn: string[], motive?: string): Promise<LocalPickItem[] | undefined>;
