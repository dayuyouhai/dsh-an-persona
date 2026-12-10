import { createLastChannel } from './controller/last_channel.js';
import { createOutboundChannel } from './controller/outbound_channel.js';
import { createSubpluginChat } from './subplugin_chat.js';
import { createSubpluginsApi } from './subplugin_wiring.js';
import { importLegacySubpluginStores } from './memory/db/subplugin_state.js';
export function createSubpluginRuntime(deps) {
    importLegacySubpluginStores(deps.state, deps.db, deps.dataDir, deps.note);
    const chat = createSubpluginChat({ ownerLog: deps.chatLog, chatOf: deps.chatOf, hub: deps.hub, note: deps.note, debug: deps.debug });
    const actions = deps.actions;
    const lastChannel = createLastChannel(deps.ledger);
    const outbound = createOutboundChannel({
        lastMark: () => lastChannel.read(),
        platformMarks: () => deps.accounts.list()
            .filter((row) => deps.isOwnerScope?.(row.who) === true)
            .map((row) => ({ scope: row.who, at: row.lastSeenAt })),
        runAction: (name, args, context) => actions.run(name, args, context),
        ...(deps.debug === undefined ? {} : { debug: deps.debug }),
    });
    const api = createSubpluginsApi({
        ctx: deps.ctx,
        settings: deps.settings,
        note: deps.note,
        state: deps.state,
        chat,
        actions,
        accounts: deps.accounts,
        debug: deps.debug,
    });
    return { chat, actions, api, lastChannel, outbound };
}
