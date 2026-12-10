import type { DatabaseSync } from 'node:sqlite';
export interface VectorMetaView {
    model: string;
    dim: number;
    points: number;
    rows: number;
    builtAt: string;
}
export declare function readVectorMeta(db: DatabaseSync, scope: string, version: number): VectorMetaView | undefined;
