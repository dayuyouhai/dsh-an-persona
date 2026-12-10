import { readHistoryTurns } from './history.js';
import { createReceiptStore, receiptLines } from './receipt.js';
import { createAttachmentPickupFromRuntime } from './attachment_pickup.js';
import { OWNER_SCOPE } from '../core/scope.js';
import { personOfScope } from '../core/identity.js';
import { dayDigestLines } from '../memory/day_summary.js';
import { todayTimelineLines } from '../memory/session_summary.js';
export function createLaneDepsFactory(host) {
    const receiptStore = createReceiptStore(host.ledger);
    return (scope) => {
        const owner = scope === OWNER_SCOPE;
        const laneChat = owner ? host.chatLog : host.chatOf(scope);
        const laneObjective = owner ? host.objective : host.objectiveOf(scope);
        return {
            tracer: host.tracer,
            bus: host.bus,
            subjective: host.subjective,
            guards: host.guards,
            persona: host.persona,
            people: host.people,
            mind: host.mind,
            objective: laneObjective,
            lookup: (request) => {
                const scoped = { ...request, sourceScope: scope, personId: personOfScope(scope) };
                return owner ? host.ownerLookup(scoped) : Promise.resolve(host.guestLookup?.(scoped) ?? []);
            },
            ...(owner && host.pickup !== undefined ? { pickupFiles: createAttachmentPickupFromRuntime(host.pickup) } : {}),
            ...(owner && host.autoRecall !== undefined ? { autoRecall: host.autoRecall } : {}),
            ...(owner && host.recallUsage !== undefined ? { recallUsage: host.recallUsage } : {}),
            ...(owner && host.ownWords !== undefined ? { ownWords: host.ownWords } : {}),
            ...(owner && host.learn !== undefined ? { learn: host.learn } : {}),
            ...(owner ? { sessionSummary: () => host.session.get()?.text, dayDigest: () => dayDigestLines(host.day, Date.now(), 2), todayTimeline: (before) => todayTimelineLines(host.session, Date.now(), before) } : {}),
            reasoner: host.reasoner,
            scope,
            reasonerName: host.reasonerName,
            brief: (inner) => host.briefOf === undefined ? host.brief(inner) : host.briefOf(scope, inner),
            ...(owner && host.selfStats !== undefined ? { selfStats: host.selfStats } : {}),
            ...(owner && host.lifeToday !== undefined ? { lifeToday: host.lifeToday } : {}),
            ...(owner && host.life !== undefined ? { lifeState: () => host.life?.()?.statePrompt() ?? [], applyLifeState: (patches, context) => { host.life?.()?.stateApply(patches, context); } } : {}),
            ...(host.constitutionOf === undefined ? {} : { constitution: () => host.constitutionOf?.(scope) ?? '' }),
            active: host.active,
            ...(host.lookupCeil === undefined ? {} : { lookupCeil: host.lookupCeil }),
            mark: host.mark,
            claimIdentity: (claim) => { if (owner)
                host.claimIdentity(claim); },
            rescheduleRemind: host.rescheduleRemind,
            history: () => readHistoryTurns(laneChat, host.historyLimit()),
            lastUserAt: (before) => laneChat.lastUserAt?.(before),
            receipt: () => receiptLines(receiptStore.read(scope)),
            saveReceipt: (receipt) => receiptStore.save(scope, receipt),
            ...(host.actions === undefined ? {} : { actions: host.actions }),
            ...(host.runAction === undefined ? {} : { runAction: host.runAction }),
        };
    };
}
export function createLaneRecorder(host) {
    return (scope, role, text, source, attachments) => {
        const log = scope === OWNER_SCOPE ? host.chatLog : host.chatOf(scope);
        log.append(role, text, undefined, attachments, undefined, source);
    };
}
