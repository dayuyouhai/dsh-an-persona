export type PromptPhaseName = 'system' | 'user';
export interface PromptShape {
    id: string;
    slot: 'system' | 'userHead' | 'state' | 'tail' | 'body' | 'parts';
    editable?: boolean;
}
export type PromptMutation = {
    ok: true;
    applied: true;
} | {
    ok: false;
    error: 'unknown-section' | 'bad-phase' | 'locked-section' | 'save-failed' | 'not-editable' | 'too-long';
};
export interface PromptAdmin {
    setOrder(phase: PromptPhaseName, id: string, order: number): PromptMutation;
    setOrders(phase: PromptPhaseName, rows: readonly {
        id: string;
        order: number;
    }[]): PromptMutation;
    setEnabled(id: string, enabled: boolean): PromptMutation;
    setText(id: string, text: string): PromptMutation;
    resetText(id: string): PromptMutation;
    reset(phase: PromptPhaseName): PromptMutation;
}
