import type { KnowledgeStore } from '../../memory/knowledge.js';
import type { Ledger } from '../../memory/db/ledger.js';
import type { LearnDigestRuntime } from '../../controller/learn_digest.js';
interface MigrateDeps {
    knowledge: KnowledgeStore;
    digest?: LearnDigestRuntime;
    ledger: Ledger;
    note?: (text: string) => void;
    now?: () => number;
}
export declare function createLegacyTeaMigrator(deps: MigrateDeps): {
    run(): Promise<void>;
};
export {};
