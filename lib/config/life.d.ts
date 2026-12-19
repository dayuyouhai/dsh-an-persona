export interface LifeSettings {
    enabled: boolean;
    thinkMinutes: number;
    maxSearchesPerDay: number;
    maxKeepsPerDay: number;
    quietEnabled: boolean;
    quietFrom: string;
    quietTo: string;
    worldEnabled: boolean;
}
export declare const LIFE_NUMBER_LIMITS: {
    readonly thinkMinutes: {
        readonly min: 10;
        readonly max: 90;
    };
    readonly maxSearchesPerDay: {
        readonly min: -1;
        readonly max: 12;
    };
    readonly maxKeepsPerDay: {
        readonly min: 0;
        readonly max: number;
    };
};
export declare const LIFE_DEFAULTS: LifeSettings;
export declare function resolveLifeSettings(raw: unknown): LifeSettings;
