export declare function simhash64(text: string): bigint;
export declare function hamming64(left: bigint, right: bigint): number;
export declare function distinctChars(text: string): number;
export declare function nearDuplicateHash(left: bigint, right: bigint, leftLength: number, rightLength: number, diversity?: number): boolean;
