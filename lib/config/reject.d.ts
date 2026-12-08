export interface RejectSettings {
    enabled: boolean;
    retries: number;
}
export declare const REJECT_NUMBER_LIMITS: {
    readonly retries: {
        readonly min: 0;
        readonly max: 3;
    };
};
export declare const REJECT_DEFAULTS: RejectSettings;
export declare function resolveRejectSettings(raw: unknown): RejectSettings;
