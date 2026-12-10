export interface ModelCatalogModel {
    id: string;
    name: string;
    description?: string;
    inputModalities?: string[];
}
export interface ModelCatalogGroup {
    id: string;
    name: string;
    models: ModelCatalogModel[];
    baseUrl?: string;
    apiKeyEnv?: string;
}
export interface ModelCatalogReasoningEffort {
    id: string;
    name: string;
    description?: string;
}
export interface ModelCatalogFailure {
    id: string;
    name: string;
    message: string;
}
export interface ModelCatalogSnapshot {
    groups: ModelCatalogGroup[];
    failures?: ModelCatalogFailure[];
    current?: {
        provider: string;
        model: string;
        reasoningEffort?: string;
    };
    reasoning?: {
        defaultEffort?: string;
        efforts: ModelCatalogReasoningEffort[];
    };
}
