import type { DatabaseSync } from 'node:sqlite';
export declare function textField(value: unknown): string;
export declare function numField(value: unknown): number;
export declare function storedVector(raw: unknown): Float32Array | undefined;
export declare function rebuildSegments(db: DatabaseSync, scope: string, generation: number, labels?: Set<number>): void;
