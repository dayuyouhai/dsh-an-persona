import type { SubpluginActionContext } from '../core/subplugin.js';
import type { ActionRun } from '../kernel/contracts/actions.js';
export interface OutboundRoute {
    scope: string;
    source: string;
    action: string;
    args: Record<string, unknown>;
}
export interface OutboundDelivery {
    ok: boolean;
    source?: string;
    line?: string;
}
export interface OutboundChannel {
    target(): OutboundRoute | undefined;
    deliver(text: string): Promise<OutboundDelivery>;
}
export interface OutboundChannelDeps {
    lastScope: () => string | undefined;
    runAction: (name: string, args: Record<string, unknown>, context: SubpluginActionContext) => Promise<ActionRun>;
    now?: () => number;
}
export declare function routeOfScope(scope: string): OutboundRoute | undefined;
export declare function createOutboundChannel(deps: OutboundChannelDeps): OutboundChannel;
