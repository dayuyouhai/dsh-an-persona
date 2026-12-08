import type { DatabaseSync } from 'node:sqlite';
export interface VectorMetaView {
    model: string;
    points: number;
    rows: number;
    builtAt: string;
}
export declare function readVectorMeta(db: DatabaseSync, scope: string, version: number, dim: number): VectorMetaView | undefined;
