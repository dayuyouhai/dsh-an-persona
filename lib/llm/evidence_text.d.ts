import type { EvidencePack } from '../memory/evidence_pack.js';
export interface EvidenceLinesOptions {
    source: 'prefetch' | 'lookup';
    startIndex: number;
}
export declare function evidenceLines(pack: EvidencePack | undefined, options: EvidenceLinesOptions): string[];
