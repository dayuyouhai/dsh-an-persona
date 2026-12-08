export interface MessageScanner {
    push(chunk: string): string[];
    speaking(): boolean;
}
export declare function createMessageScanner(): MessageScanner;
