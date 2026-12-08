export type JsonRoot = Record<string, unknown>;
export declare function rootOf(text: string): JsonRoot | undefined;
export declare function at(root: JsonRoot, path: string[]): unknown;
