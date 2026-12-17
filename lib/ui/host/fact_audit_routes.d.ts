import type { HttpRequestLike, HttpResponseLike } from '../../core/types.js';
import type { FactGuardApi } from './fact_audit_api.js';
import type { FactView } from '../../memory/fact_view.js';
import type { CalibrationApi } from './calibration.js';
import type { FactLabelStore } from '../../memory/fact_labels.js';
import { type CardAuditDeps } from './card_audit_routes.js';
export interface FactAuditRouteDeps {
    factGuard?: FactGuardApi;
    factLabels?: FactLabelStore;
    calibration?: CalibrationApi;
    cardAudit?: CardAuditDeps;
}
export declare function handleFactList(url: URL, res: HttpResponseLike, deps: {
    people: {
        ownerCard(): {
            who: string;
        };
    };
    facts?: FactView;
}): void;
export declare function handleFactAudit(req: HttpRequestLike, res: HttpResponseLike, url: URL, path: string, method: string, deps: FactAuditRouteDeps): Promise<boolean>;
