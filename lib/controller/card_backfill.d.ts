import type { DatabaseSync } from 'node:sqlite';
import type { InferPort } from '../llm/gateway.js';
import type { FactGuardReviewPort } from './consolidation_facts.js';
import { extractCardBackfillWindow } from './card_backfill_extract.js';
import type { SubjectiveLog } from '../memory/subjective.js';
import type { CardBackfill, CardBackfillStatus } from '../memory/card_backfill_types.js';
export type { CardBackfill, CardBackfillState, CardBackfillStatus } from '../memory/card_backfill_types.js';
export interface CardBackfillChatLine {
    id: string;
    at: string;
    role: string;
    text: string;
    src?: string;
}
export interface CardBackfillDeps {
    db: DatabaseSync;
    chat: {
        all(): readonly CardBackfillChatLine[];
    };
    infer: InferPort;
    factGuard?: FactGuardReviewPort;
    subjective?: SubjectiveLog;
    extract?: typeof extractCardBackfillWindow;
    now?: () => Date;
    scope?: string;
    pronoun?: string;
    onStatus?: (status: CardBackfillStatus) => void;
}
export declare function createCardBackfill(deps: CardBackfillDeps): CardBackfill;
