import { buildReceipt } from './receipt.js';
export function applyOutboundReceipt(input) {
    const receipt = buildReceipt({
        turnId: input.turnId,
        at: input.at,
        lookup: input.lookup,
        todos: input.todos,
        actions: input.actions,
        mind: input.mind,
        mark: input.mark,
        experience: input.experience,
        chat: input.action.kind === 'speak' ? input.action.segments.length : 0,
        images: input.images,
        admitted: input.admitted,
    });
    const plan = input.plan;
    if (input.allowed && plan.kind === 'speak' && input.onMessage !== undefined) {
        input.action.segments.slice(input.heldStart).forEach((segment, offset) => {
            input.onMessage?.(segment, input.heldStart + offset);
        });
    }
    receipt.writes.chat = plan.kind === 'speak' ? plan.segments.length : 0;
    input.saveReceipt?.(receipt);
    return { action: input.action, plan, receipt };
}
