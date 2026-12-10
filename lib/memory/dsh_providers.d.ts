export interface DshProvider {
    id: string;
    displayName?: string;
    baseUrl?: string;
    apiKeyEnv?: string;
    models: string[];
}
export declare function parseProviders(text: string): DshProvider[];
export declare function readDshProviders(dshHome?: string): DshProvider[];
