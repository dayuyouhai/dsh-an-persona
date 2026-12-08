export type ModelCapabilityValue = boolean | undefined;
export interface ModelCapabilityErrors {
    image?: string;
    file?: string;
    search?: string;
}
export interface ModelCapabilitySnapshot {
    provider: string;
    model: string;
    image: ModelCapabilityValue;
    file: ModelCapabilityValue;
    fileMode?: 'native' | 'text';
    search: ModelCapabilityValue;
    searchMode?: 'native' | 'host' | 'unknown';
    checkedAt: string;
    errors?: ModelCapabilityErrors;
}
