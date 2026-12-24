import { readHistoryTurns } from './history.js';
import { createReceiptStore, receiptLines } from './receipt.js';
import { createAttachmentPickupFromRuntime } from './attachment_pickup.js';
import { OWNER_SCOPE, scopeKind } from '../core/scope.js';
import { decideReplyMood } from '../behavior/reply_mood.js';
import { personOfScope } from '../core/identity.js';
import { dayDigestLines } from '../memory/day_summary.js';
import { recentSessionSummaryLines, todayTimelineLines } from '../memory/session_summary.js';
import { compilePlan } from '../memory/evidence_pack.js';
import { DEFAULT_EVIDENCE_MAX, resolveLookupMax } from '../core/evidence_limits.js';
function recentUserMessages(log) {
    const cutoff = Date.now() - 10 * 60 * 1000;
    return log.recent(20).filter((row) => row.role === 'user' && Date.parse(row.at) >= cutoff).length;
}
export function createLaneDepsFactory(host) {
    const receiptStore = createReceiptStore(host.ledger);
    return (scope) => {
        const owner = scope === OWNER_SCOPE;
        const pendingCommits = [];
        const laneChat = owner ? host.chatLog : host.chatOf(scope);
        const laneObjective = owner ? host.objective : host.objectiveOf(scope);
        const carriedRecords = () => {
            const store = host.turnCommits;
            if (store === undefined)
                return [];
            const history = readHistoryTurns(laneChat, host.historyLimit());
            const beforeAt = history.find((turn) => typeof turn.at === 'string' && turn.at !== '')?.at;
            return store.carried(scope, beforeAt === undefined ? {} : { beforeAt });
        };
        const carried = () => {
            const records = carriedRecords();
            if (!owner)
                return records;
            return [...records, ...recentSessionSummaryLines(host.session, Date.now())];
        };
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
            ...(owner
                ? (host.ownerLookupPack === undefined
                    ? {}
                    : { lookupPack: host.ownerLookupPack, ...(host.lookupMax === undefined ? {} : { lookupMax: host.lookupMax }) })
                : host.guestLookup === undefined
                    ? {}
                    : {
                        lookupPack: async (plan) => compilePlan(plan, {
                            lookup: (request) => host.guestLookup?.({ ...request, sourceScope: scope, personId: personOfScope(scope) }) ?? [],
                            muted: new Set(),
                            now: Date.now(),
                            maxItems: resolveLookupMax(DEFAULT_EVIDENCE_MAX),
                            gate: 'wide',
                        }),
                    }),
            ...(owner && host.pickup !== undefined ? { pickupFiles: createAttachmentPickupFromRuntime(host.pickup) } : {}),
            ...(owner && host.autoRecall !== undefined ? { autoRecall: host.autoRecall } : {}),
            ...(owner && host.recallUsage !== undefined ? { recallUsage: host.recallUsage } : {}),
            ...(owner && host.onOwnerRecall !== undefined ? { onOwnerRecall: host.onOwnerRecall } : {}),
            ...(owner && host.ownWords !== undefined ? { ownWords: host.ownWords } : {}),
            ...(owner && host.learn !== undefined ? { learn: host.learn } : {}),
            ...(owner && host.search !== undefined ? { search: host.search } : {}),
            ...(owner ? { dayDigest: () => dayDigestLines(host.day, Date.now(), 2), todayTimeline: (before) => todayTimelineLines(host.session, Date.now(), before) } : {}),
            ...(owner || host.turnCommits !== undefined ? { carried } : {}),
            ...(host.turnCommits === undefined ? {} : {
                turnCommit: (input) => {
                    const store = host.turnCommits;
                    if (store === undefined)
                        return;
                    pendingCommits.push(input);
                    while (pendingCommits.length > 0) {
                        const next = pendingCommits[0];
                        if (next === undefined)
                            break;
                        store.commit({ scope, at: next.at, ...(next.record === undefined ? {} : { record: next.record }), reply: next.reply, ...(next.chatIds === undefined ? {} : { chatIds: next.chatIds }) });
                        pendingCommits.shift();
                    }
                },
            }),
            reasoner: host.reasoner,
            scope,
            ...(host.factGate === undefined ? {} : { factGate: host.factGate }),
            reasonerName: host.reasonerName,
            brief: (inner) => host.briefOf === undefined ? host.brief(inner) : host.briefOf(scope, inner),
            ...(owner && host.selfStats !== undefined ? { selfStats: host.selfStats } : {}),
            ...(owner && host.lifeToday !== undefined ? { lifeToday: host.lifeToday } : {}),
            ...(owner && host.life !== undefined ? { lifeState: () => host.life?.()?.statePrompt() ?? [], applyLifeState: (patches, context) => { host.life?.()?.stateApply(patches, context); }, applyPlans: (ops, at) => { host.life?.()?.statePlanApply?.(ops, at); }, worldBeat: (beat) => { host.life?.()?.worldBeat?.(beat); } } : {}),
            ...(host.constitutionOf === undefined ? {} : { constitution: () => host.constitutionOf?.(scope) ?? '' }),
            active: host.active,
            ...(host.reply === undefined ? {} : {
                replyMood: (input) => {
                    const store = host.reply;
                    const dynamics = host.persona.disposition();
                    const card = host.people.cardFor(scope);
                    const decision = decideReplyMood({
                        text: input.text,
                        isOwner: owner,
                        isPublic: scopeKind(scope) === 'public',
                        mentions: input.mentions,
                        initiative: dynamics.initiative,
                        warmth: dynamics.warmth,
                        closeness: card?.relation.closeness ?? 0.4,
                        traits: host.persona.profile().selections.traits,
                        recentUserMessages: recentUserMessages(laneChat),
                        consecutiveIgnores: store.state(scope).consecutiveIgnores,
                        settings: store.current(),
                    });
                    store.noteDecision(scope, decision);
                    return decision;
                },
            }),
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
        const saved = log.append(role, text, undefined, attachments, undefined, source);
        return typeof saved === 'object' && saved !== null && 'id' in saved && typeof saved.id === 'string' ? saved.id : undefined;
    };
}
