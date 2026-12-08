export declare function guideVersion(): string;
export interface GuideState {
    version: string;
    dismissed: boolean;
}
export declare function readGuide(): GuideState;
export declare function dismissGuide(): GuideState;
