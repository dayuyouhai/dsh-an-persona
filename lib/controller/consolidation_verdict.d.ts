export type ConsolidationFailure = 'refused' | 'broken' | 'timeout' | 'no-model' | 'busy' | 'empty-batch' | 'uncovered' | 'store';
export declare function snippetOf(text: string, limit?: number): string;
export declare function judgeOutput(text: string): {
    failure: 'refused' | 'broken';
    reason: string;
};
export declare function retryableFailure(failure: ConsolidationFailure | undefined): boolean;
