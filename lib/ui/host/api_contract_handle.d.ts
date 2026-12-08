export interface PersonaApiHandle {
    registered: boolean;
    reason?: string;
    dispose(): void;
}
