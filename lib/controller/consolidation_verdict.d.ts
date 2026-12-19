export type ConsolidationFailure = 'refused' | 'broken' | 'timeout' | 'no-model' | 'queue-full' | 'empty-batch' | 'uncovered' | 'store';
export declare function snippetOf(text: string, limit?: number): string;
export declare function judgeOutput(text: string): {
    failure: 'refused' | 'broken';
    reason: string;
};
export declare function retryableFailure(failure: ConsolidationFailure | undefined): boolean;
export declare function environmentFailure(failure: ConsolidationFailure | undefined): boolean;
export declare function environmentReason(reason: string): boolean;
