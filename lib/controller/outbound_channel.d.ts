import type { SubpluginActionContext } from '../core/subplugin.js';
import type { ActionRun } from '../kernel/contracts/actions.js';
import type { DebugEntry } from '../memory/debug_log.js';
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
    panelOnly?: boolean;
    unsent?: string;
}
export interface OutboundMark {
    scope: string;
    at: string;
}
export interface OutboundChannel {
    target(): OutboundRoute | undefined;
    deliver(text: string): Promise<OutboundDelivery>;
}
export interface OutboundChannelDeps {
    lastMark: () => OutboundMark | undefined;
    platformMarks?: () => OutboundMark[];
    runAction: (name: string, args: Record<string, unknown>, context: SubpluginActionContext) => Promise<ActionRun>;
    debug?: {
        write(entry: DebugEntry): void;
    };
    now?: () => number;
}
export declare function routeOfScope(scope: string): OutboundRoute | undefined;
export declare function createOutboundChannel(deps: OutboundChannelDeps): OutboundChannel;
