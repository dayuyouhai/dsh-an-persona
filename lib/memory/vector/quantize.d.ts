export declare const IVF_CLUSTERS = 256;
export declare const IVF_PROBE = 8;
export interface QuantizedMatrix {
    codes: Int8Array;
    scales: Float32Array;
    labels: Uint8Array;
    centroids: Float32Array;
    postingsOffsets: Uint32Array;
    postings: Uint32Array;
}
export declare function bucketOf(vector: Float32Array, offset?: number): number;
export declare function labelsForQuery(query: Float32Array): Uint8Array;
export declare function quantizeMatrix(vectors: Float32Array, count: number, dim: number): QuantizedMatrix;
export declare function probeClusters(centroids: Float32Array, query: Float32Array, dim: number): Uint8Array;
export declare function int8Dot(codes: Int8Array, offset: number, query: Float32Array, dim: number): number;
export declare function quantizeRow(values: Float32Array, offset: number, codes: Int8Array, codeOffset: number, dim: number): number;
export declare function bucketOfCodes(codes: Int8Array, offset?: number): number;
export declare function indexFromCodes(codes: Int8Array, scales: Float32Array, count: number, dim: number): QuantizedMatrix;
