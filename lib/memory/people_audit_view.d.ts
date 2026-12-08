import type { DatabaseSync } from 'node:sqlite';
import type { FactAuditView } from './people_belief.js';
export declare function auditViewsOf(conn: DatabaseSync, who: string): Map<string, FactAuditView>;
