import type { DbHandle } from '../memory/db/connect.js';
import type { EvidencePack } from '../memory/evidence_pack.js';
export interface RecallObserverDeps {
    handle?: DbHandle;
    chat: {
        byId?: (id: string) => {
            text?: string;
            role?: string;
            at?: string;
        } | undefined;
    };
    now?: () => number;
}
export declare function createRecallObserver(deps: RecallObserverDeps): (input: {
    query: string;
    at: string;
    evidence: EvidencePack;
}) => void;
