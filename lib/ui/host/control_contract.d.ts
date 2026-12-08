import type { ModuleId, ModuleMutation } from '../../kernel/contracts/module.js';
import type { PromptMutation, PromptPhaseName } from '../../kernel/contracts/prompt.js';
export interface ControlApi {
    manifest(): unknown;
    invoke(id: string): Promise<{
        ok: boolean;
        id: string;
        reason?: string;
    }>;
    setEnabled(id: string, enabled: boolean): {
        ok: boolean;
        error?: string;
    };
    setModuleEnabled(id: ModuleId, enabled: boolean, options?: {
        cascade?: boolean;
    }): ModuleMutation;
    setModuleOrder(order: readonly ModuleId[]): {
        ok: boolean;
        error?: string;
        restartRequired?: boolean;
    };
    setPromptOrder(phase: PromptPhaseName, id: string, order: number): PromptMutation;
    setPromptOrders(phase: PromptPhaseName, rows: readonly {
        id: string;
        order: number;
    }[]): PromptMutation;
    setPromptEnabled(id: string, enabled: boolean): PromptMutation;
    setPromptText(id: string, text: string): PromptMutation;
    resetPromptText(id: string): PromptMutation;
    resetPrompt(phase: PromptPhaseName): PromptMutation;
    repairDiary(date: string): Promise<{
        ok: boolean;
        date: string;
        reason?: string;
    }>;
}
