import { createWakeScheduler, inSpeakCooldown } from './wake_scheduler.js';
import { buildImagineScene, buildSharePageScene } from './wake_scene.js';
import { buildRemindScene } from './remind_scene.js';
import { buildSharePage } from './share_page.js';
import { decideSpeakUrge } from './share_urge.js';
import { createShareLedger, SHARE_MIN_GAP_MS } from './share_ledger.js';
export function setupWake(deps) {
    const now = deps.now ?? (() => Date.now());
    const shareLedger = createShareLedger(deps.ledger);
    const stamp = () => new Date(now()).toISOString();
    const emit = async (result) => {
        const segments = result.plan.segments;
        for (let index = 0; index < segments.length; index += 1) {
            const segment = segments[index];
            if (segment === undefined)
                continue;
            const delivered = deps.deliver === undefined ? undefined : await deps.deliver(segment);
            const unsent = delivered !== undefined && !delivered.ok && delivered.panelOnly !== true ? (delivered.unsent ?? '没送到平台') : undefined;
            deps.append('persona', segment, index === 0 ? result.why : undefined, 'wake', delivered?.ok === true ? delivered.source : undefined, unsent);
        }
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
            ...(scene.length === 0 ? {} : { wakeContext: scene }),
        });
        deps.markReminded(due.map((item) => item.id));
        if (result.plan.kind === 'speak')
            await emit(result);
    };
    const share = async () => {
        const settings = deps.settings();
        if (!settings.enabled)
            return false;
        const nowMs = now();
        if (inSpeakCooldown(deps.lastWakeAt(), nowMs, settings.idleMinutes))
            return true;
        const previousShare = shareLedger.lastShareAt();
        if (previousShare !== undefined) {
            const at = Date.parse(previousShare);
            if (Number.isFinite(at) && nowMs - at < SHARE_MIN_GAP_MS)
                return false;
        }
        const page = buildSharePage({
            todos: deps.todos(),
            events: deps.events(),
            mind: deps.mindEntries(),
            learn: deps.learnEntries(),
            now: nowMs,
            limit: 3,
        }, (id, pending, at) => shareLedger.isCooling(id, pending, at));
        if (page.entries.length === 0)
            return false;
        if (shareLedger.samePage(page))
            return false;
        const at = stamp();
        const urge = decideSpeakUrge({ ...deps.urge(), hasPending: page.hasPending });
        const roll = deps.random ?? Math.random;
        if (page.hasPending !== true && roll() >= urge) {
            shareLedger.recordPage(page, at);
            deps.markWake(at);
            return true;
        }
        const result = await deps.feed({
            text: '',
            trigger: 'timer',
            wake: true,
            ordinary: true,
            inner: true,
            wakeContext: buildSharePageScene(page, nowMs),
            shareSources: page.entries.map((entry) => entry.id),
        });
        deps.markWake(at);
        shareLedger.recordPage(page, at);
        if (result.plan.kind === 'speak') {
            shareLedger.recordShare(result.source, at);
            await emit(result);
        }
        return true;
    };
    const imagine = async () => {
        const settings = deps.settings();
        if (!settings.imagine)
            return false;
        const nowMs = now();
        if (inSpeakCooldown(deps.lastWakeAt(), nowMs, settings.idleMinutes))
            return true;
        const at = stamp();
        const roll = deps.random ?? Math.random;
        if (roll() * 100 >= settings.imagineRate) {
            deps.markWake(at);
            return true;
        }
        const seeds = deps.imagineSeeds?.();
        if (seeds === undefined) {
            deps.markWake(at);
            return true;
        }
        await deps.feed({
            text: '',
            trigger: 'timer',
            wake: true,
            ordinary: true,
            inner: true,
            thinkOnly: 'imagine',
            wakeContext: buildImagineScene(seeds, 'think'),
        });
        deps.markWake(at);
        return true;
    };
    const scheduler = createWakeScheduler({
        enabled: () => deps.active(),
        idleMinutes: () => deps.settings().idleMinutes,
        lastTalkAt: deps.lastTalkAt,
        hasWork: () => {
            const dirty = deps.hasUserTalkAfter(deps.watermarkAt());
            if (deps.life?.due() === true)
                return true;
            if (dirty)
                return false;
            const settings = deps.settings();
            if (!settings.enabled && !settings.imagine)
                return false;
            const lastWake = deps.lastWakeAt();
            if (lastWake === undefined)
                return true;
            const at = Date.parse(lastWake);
            return !Number.isFinite(at) || now() - at >= settings.idleMinutes * 60_000;
        },
        retry: () => deps.settings().retry,
        maxRetries: () => deps.settings().maxRetries,
        watermarkAt: deps.watermarkAt,
        run: async ({ kind }) => {
            if (kind === 'remind') {
                await remind();
                return;
            }
            const dirty = deps.lastTalkAt() !== undefined && deps.hasUserTalkAfter(deps.watermarkAt());
            const life = await deps.life?.think();
            if (life === 'ran')
                return;
            if (dirty)
                return;
            if (await share())
                return;
            if (await imagine())
                return;
            deps.markWake(stamp());
        },
        now,
        ...(deps.onTrace === undefined ? {} : { onTrace: deps.onTrace }),
    });
    return {
        tick: () => scheduler.tick(),
        stats: () => scheduler.stats(),
        poke: () => scheduler.poke(),
    };
}
export async function runDebugWake(input) {
    const result = await input.feed({
        text: '',
        trigger: 'timer',
        wake: true,
        ordinary: true,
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
    for (let index = 0; index < segments.length; index += 1) {
        const segment = segments[index];
        if (segment === undefined)
            continue;
        const delivered = input.deliver === undefined ? undefined : await input.deliver(segment);
        const unsent = delivered !== undefined && !delivered.ok && delivered.panelOnly !== true ? (delivered.unsent ?? '没送到平台') : undefined;
        input.append('persona', segment, index === 0 ? result.why : undefined, 'wake', delivered?.ok === true ? delivered.source : undefined, unsent);
    }
    return { spoke: true, segments, ...(result.why === undefined ? {} : { why: result.why }) };
}
