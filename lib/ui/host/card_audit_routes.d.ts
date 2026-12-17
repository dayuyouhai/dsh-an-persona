import type { HttpRequestLike, HttpResponseLike } from '../../core/types.js';
import type { FactGuardApi } from './fact_audit_api.js';
import type { FactView } from '../../memory/fact_view.js';
import type { SubjectiveLog } from '../../memory/subjective.js';
import type { CardRepair } from '../../memory/card_repair.js';
import type { CardBackfill } from '../../memory/card_backfill_types.js';
import { type ChatLookup } from '../../memory/answer_card.js';
export interface CardAuditDeps {
    subjective: SubjectiveLog;
    facts?: FactView;
    factGuard?: FactGuardApi;
    cardRepair?: CardRepair;
    cardBackfill?: CardBackfill;
    chatById?: ChatLookup;
    labelsFor?: (key: string) => string[];
}
export declare function handleCardAudit(req: HttpRequestLike, res: HttpResponseLike, url: URL, path: string, method: string, deps: CardAuditDeps | undefined): Promise<boolean>;
