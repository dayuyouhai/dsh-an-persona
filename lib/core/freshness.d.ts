export interface StaleBuild {
    file: string;
    at: string;
    message: string;
}
export declare function packageRoot(entryUrl: string): string;
export declare function staleBuild(entryUrl: string): StaleBuild | undefined;
