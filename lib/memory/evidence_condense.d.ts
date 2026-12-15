import type { EvidenceItem } from './evidence_pack.js';
import type { SummaryIndex } from './summary_index.js';
export interface CondenseDeps {
    summary?: Pick<SummaryIndex, 'sessionAt' | 'sectionAt'>;
}
export declare function mergeEvidenceTags(prior: EvidenceItem, next: EvidenceItem): EvidenceItem;
export declare function condenseItems(items: EvidenceItem[], deps: CondenseDeps): EvidenceItem[];
