import type { ModuleId, ModuleStatus } from './module.js';
export interface PanelContribution {
    id: string;
    module: ModuleId;
    title: string;
    order: number;
}
export interface PanelCard extends PanelContribution {
    status: ModuleStatus;
    reason?: string;
    counts: {
        prompts: number;
        jobs: number;
        routes: number;
    };
}
export interface PanelRegistry {
    register(contribution: PanelContribution): void;
    freeze(): void;
    frozen(): boolean;
    all(): readonly PanelContribution[];
    cards(): readonly PanelCard[];
}
