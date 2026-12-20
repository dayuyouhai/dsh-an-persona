import { createWakeScheduler } from './wake_scheduler.js';
import { buildImagineScene, buildMomentScene } from './wake_scene.js';
import { imagineRhythm } from './imagine_rhythm.js';
import { speakCooldownUntil } from './quiet_window.js';
import { buildRemindScene } from './remind_scene.js';
import { renderPlanLines } from '../core/life_plan.js';
import { buildMomentPage } from './moment_page.js';
import { createMomentLedger } from './moment_ledger.js';
export function setupWake(deps) {
    const now = deps.now ?? (() => Date.now());
    const momentLedger = createMomentLedger(deps.ledger);
    const stamp = () => new Date(now()).toISOString();
    const emit = async (result) => {
        const segments = result.plan.segments;
        const chatIds = [];
        for (let index = 0; index < segments.length; index += 1) {
            const segment = segments[index];
            if (segment === undefined)
                continue;
            const delivered = deps.deliver === undefined ? undefined : await deps.deliver(segment);
            const unsent = delivered !== undefined && !delivered.ok && delivered.panelOnly !== true ? (delivered.unsent ?? '没送到平台') : undefined;
            const id = deps.append('persona', segment, index === 0 ? result.why : undefined, 'wake', delivered?.ok === true ? delivered.source : undefined, unsent);
            if (id !== undefined && id !== '')
                chatIds.push(id);
        }
        result.commitTurn?.(chatIds);
    };
    const remind = async () => {
        const due = deps.dueReminders();
        if (due.length === 0)
            return;
        const nowMs = now();
        const scene = buildRemindScene({ due, now: nowMs });
        const result = await deps.feed({
            text: '',
            trigger: 'timer',
            wake: true,
            ordinary: true,
            deferCommit: true,
            ...(scene.length === 0 ? {} : { wakeContext: scene }),
        });
        deps.markReminded(due.map((item) => item.id));
        if (result.plan.kind === 'speak')
            await emit(result);
    };
    const moment = async () => {
        if (deps.ownTimeEnabled?.() === false)
            return false;
        const settings = deps.settings();
        if (!settings.enabled && !settings.imagine)
            return false;
        const nowMs = now();
        const rhythm = settings.imagine ? imagineRhythm(deps.mindEntries(), nowMs) : undefined;
        const page = buildMomentPage({
            todos: deps.todos(),
            events: deps.events(),
            mind: deps.mindEntries(),
            learn: deps.learnEntries(),
            now: nowMs,
            said: (id) => momentLedger.saidOf(id),
            blocked: momentLedger.recentSaid(3),
            ...(deps.random === undefined ? {} : { random: deps.random }),
        });
        const factBits = deps.momentFacts?.() ?? {};
        const lastSpokeAt = momentLedger.lastSpokeAt();
        const replied = lastSpokeAt === undefined || factBits.repliedSinceLastSpoke === undefined
            ? undefined
            : factBits.repliedSinceLastSpoke(lastSpokeAt);
        const quiet = deps.speakQuiet?.();
        const coolingUntil = settings.enabled && replied === false && quiet !== undefined && lastSpokeAt !== undefined
            ? speakCooldownUntil({ lastSpokeAt, now: nowMs, replied, quiet })
            : undefined;
        const hasSpeak = settings.enabled && coolingUntil === undefined;
        const hasThink = settings.imagine;
        if (!hasSpeak && !hasThink)
            return false;
        const island = deps.life?.islandBoard?.(nowMs);
        const planLines = renderPlanLines(deps.life?.stateView?.(nowMs)?.plans ?? [], nowMs);
        const facts = {
            ...(deps.lastTalkAt() === undefined ? {} : { lastTalkAt: deps.lastTalkAt() }),
            ...(lastSpokeAt === undefined ? {} : { lastSpokeAt }),
            ...(factBits.lastEntry === undefined ? {} : { lastEntry: factBits.lastEntry }),
            ...(factBits.lastUser === undefined ? {} : { lastUser: factBits.lastUser }),
            ...(replied === undefined ? {} : { repliedSinceLastSpoke: replied }),
            mood: deps.mood?.() ?? [],
            board: [...(deps.board?.() ?? [])],
            ...(settings.imagine ? { seeds: deps.imagineSeeds?.(rhythm?.todayCount) } : {}),
            ...(island === undefined ? {} : { island }),
            ...(planLines.length === 0 ? {} : { planLines }),
        };
        const scene = buildMomentScene({
            page,
            facts,
            now: nowMs,
            hasSpeak,
            hasThink,
            ...(coolingUntil === undefined ? {} : { speakCoolingUntil: coolingUntil }),
        });
        const at = stamp();
        const sources = page.entries.map((entry) => ({ id: entry.id, text: entry.text }));
        const base = {
            text: '',
            trigger: 'timer',
            wake: true,
            ordinary: true,
            inner: true,
            deferCommit: true,
            wakeContext: scene,
            lifeInScene: island !== undefined,
            allowMind: settings.imagine,
            factEvidence: scene,
            ...(sources.length === 0 ? {} : { factSources: sources }),
            ...(page.entries.length === 0 ? {} : { momentSources: page.entries.map((entry) => entry.id) }),
            ...(hasSpeak ? {} : { thinkOnly: 'imagine' }),
        };
        let result = await deps.feed(base);
        deps.markWake(at);
        if (result.plan.kind !== 'speak' && result.rejections.some((item) => item.name === 'fact')) {
            const retryScene = [
                ...scene,
                '',
                '【刚才那句没过事实闸】那一句里有对不上出处的说法。改成感受、猜测，或换一条有出处的；再不过就这一拍不说。',
            ];
            result = await deps.feed({ ...base, wakeContext: retryScene, factEvidence: retryScene });
        }
        if (hasSpeak && result.plan.kind === 'speak') {
            momentLedger.recordSpoke(at, result.source);
            await emit(result);
        }
        return true;
    };
    const speakHold = () => {
        const settings = deps.settings();
        if (!settings.enabled)
            return undefined;
        const quiet = deps.speakQuiet?.();
        if (quiet === undefined)
            return undefined;
        const lastSpokeAt = momentLedger.lastSpokeAt();
        if (lastSpokeAt === undefined)
            return undefined;
        const replied = deps.momentFacts?.().repliedSinceLastSpoke?.(lastSpokeAt);
        if (replied === undefined || replied)
            return undefined;
        return speakCooldownUntil({ lastSpokeAt, now: now(), replied, quiet });
    };
    const scheduler = createWakeScheduler({
        enabled: () => deps.active(),
        idleMinutes: () => deps.settings().idleMinutes,
        lastTalkAt: deps.lastTalkAt,
        hasWork: () => {
            if (deps.ownTimeEnabled?.() === false)
                return false;
            if (deps.life?.due() === true)
                return true;
            const settings = deps.settings();
            if (!settings.enabled && !settings.imagine)
                return false;
            if (speakHold() !== undefined && !settings.imagine)
                return false;
            const lastWake = deps.lastWakeAt();
            if (lastWake === undefined)
                return true;
            const at = Date.parse(lastWake);
            return !Number.isFinite(at) || now() - at >= settings.idleMinutes * 60_000;
        },
        retry: () => deps.settings().retry,
        maxRetries: () => deps.settings().maxRetries,
        run: async ({ kind }) => {
            if (kind === 'remind') {
                await remind();
                return;
            }
            if (deps.ownTimeEnabled?.() === false)
                return;
            await deps.life?.prepareIsland?.();
            await deps.life?.think();
            await moment();
        },
        now,
        ...(deps.onTrace === undefined ? {} : { onTrace: deps.onTrace }),
    });
    return {
        tick: () => scheduler.tick(),
        stats: () => scheduler.stats(),
        poke: (signal) => scheduler.poke(signal),
    };
}
export async function runDebugWake(input) {
    const result = await input.feed({
        text: '',
        trigger: 'timer',
        wake: true,
        ordinary: true,
        deferCommit: true,
        wakeContext: input.scene,
        inner: true,
    });
    if (result.plan.kind !== 'speak') {
        if (input.thread !== undefined)
            input.remember?.(input.thread);
        return { spoke: false, segments: [], ...(result.why === undefined ? {} : { why: result.why }) };
    }
    if (input.thread?.id !== undefined)
        input.markThreadSpoken?.(input.thread.id);
    const segments = result.plan.segments;
    const chatIds = [];
    for (let index = 0; index < segments.length; index += 1) {
        const segment = segments[index];
        if (segment === undefined)
            continue;
        const delivered = input.deliver === undefined ? undefined : await input.deliver(segment);
        const unsent = delivered !== undefined && !delivered.ok && delivered.panelOnly !== true ? (delivered.unsent ?? '没送到平台') : undefined;
        const id = input.append('persona', segment, index === 0 ? result.why : undefined, 'wake', delivered?.ok === true ? delivered.source : undefined, unsent);
        if (id !== undefined && id !== '')
            chatIds.push(id);
    }
    result.commitTurn?.(chatIds);
    return { spoke: true, segments, ...(result.why === undefined ? {} : { why: result.why }) };
}
export { buildImagineScene };
