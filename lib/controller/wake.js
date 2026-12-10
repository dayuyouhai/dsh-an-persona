import { createWakeScheduler, inSpeakCooldown } from './wake_scheduler.js';
import { buildImagineScene, buildNormalScene } from './wake_scene.js';
import { buildRemindScene } from './remind_scene.js';
export function setupWake(deps) {
    const now = deps.now ?? (() => Date.now());
    const speak = async (kind = 'check') => {
        const settings = deps.settings();
        if (!settings.speak)
            return;
        if (kind !== 'remind') {
            const previous = deps.lastWakeAt();
            if (inSpeakCooldown(previous, now(), settings.idleMinutes))
                return;
        }
        const due = deps.dueReminders();
        if (kind === 'remind' && due.length === 0)
            return;
        const nowMs = now();
        const stamp = new Date(nowMs).toISOString();
        const roll = deps.random ?? Math.random;
        const thought = due.length === 0 && kind !== 'remind' ? deps.nextThought?.() : undefined;
        const seeds = thought === undefined && due.length === 0 ? deps.imagineSeeds?.() : undefined;
        const generalImagine = thought === undefined && seeds !== undefined && settings.imagine && roll() * 100 < settings.imagineRate;
        if (thought === undefined && !generalImagine && due.length === 0) {
            deps.markWake(stamp);
            return;
        }
        const imagine = thought !== undefined && settings.imagine && roll() * 100 < settings.mindImagineRate;
        const reminderScene = due.length === 0 ? [] : buildRemindScene({ due, now: nowMs });
        const lastScene = deps.lastScene?.();
        const scene = due.length > 0
            ? reminderScene
            : imagine
                ? buildImagineScene({
                    a: thought?.text ?? '',
                    ...(thought?.background === undefined || thought.background.text === thought.text
                        ? {}
                        : { b: thought.background.text }),
                }, 'think')
                : generalImagine
                    ? buildImagineScene(seeds, 'think')
                    : buildNormalScene({
                        thread: thought,
                        minutes: settings.idleMinutes,
                        now: nowMs,
                        recall: [],
                        lastScene,
                    });
        const thinkOnly = due.length === 0 && (imagine || generalImagine) ? 'imagine' : undefined;
        const result = await deps.feed({
            text: '',
            trigger: 'timer',
            wake: true,
            ordinary: true,
            ...(due.length === 0 ? { inner: true } : {}),
            ...(thinkOnly === undefined ? {} : { thinkOnly }),
            ...(scene.length === 0 ? {} : { wakeContext: scene }),
            ...(thought !== undefined && !imagine && due.length === 0
                ? {
                    wakeEntry: thought,
                    ...(lastScene === undefined ? {} : { wakeAnchor: lastScene }),
                }
                : {}),
        });
        deps.markWake(stamp);
        if (due.length > 0)
            deps.markReminded(due.map((item) => item.id));
        if (result.plan.kind !== 'speak') {
            if (thought !== undefined && !imagine)
                deps.remember(thought);
            return;
        }
        if (thought !== undefined && !imagine)
            deps.markThreadSpoken?.(thought.id);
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
    const scheduler = createWakeScheduler({
        enabled: () => deps.active(),
        wakeEnabled: () => deps.settings().enabled,
        idleMinutes: () => deps.settings().idleMinutes,
        lastTalkAt: deps.lastTalkAt,
        hasWork: () => {
            const dirty = deps.hasUserTalkAfter(deps.watermarkAt());
            if (deps.life?.due() === true)
                return true;
            if (dirty)
                return false;
            const settings = deps.settings();
            if (!settings.speak)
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
            if (kind !== 'remind') {
                const dirty = deps.lastTalkAt() !== undefined && deps.hasUserTalkAfter(deps.watermarkAt());
                const thought = await deps.life?.think();
                if (thought === 'ran')
                    return;
                if (dirty)
                    return;
            }
            await speak(kind ?? 'check');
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
        wakeContext: input.scene,
        inner: true,
        ...(input.wakeEntry === undefined ? {} : { wakeEntry: input.wakeEntry }),
        ...(input.wakeAnchor === undefined ? {} : { wakeAnchor: input.wakeAnchor }),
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
