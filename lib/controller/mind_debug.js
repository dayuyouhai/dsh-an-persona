import { runDebugWake } from './wake.js';
import { buildImagineScene, buildNormalScene, pickLastScene } from './wake_scene.js';
import { createMindRecall } from './mind_queries.js';
export function setupMindDebug(deps) {
    return createMindDebug({
        mind: deps.mind,
        feed: (input) => deps.pipeline.feed(input),
        append: (role, text, why, src, source) => deps.chat.append(role, text, why, undefined, src, source),
        deliver: (text) => deps.outbound.deliver(text),
        lookup: deps.lookup,
        recentMessages: () => deps.chat.page({ limit: 20 }).messages,
    });
}
export function createMindDebug(deps) {
    const recall = createMindRecall({ lookup: deps.lookup });
    return async (mode) => {
        if (mode === 'imagine') {
            const seeds = deps.mind.imagineSeeds();
            if (seeds === undefined) {
                return { ok: true, spoke: false, segments: [], reason: '脑子里还没有能拿来联想的念头' };
            }
            const run = await runDebugWake({
                scene: buildImagineScene(seeds, 'show'),
                feed: deps.feed,
                append: deps.append,
                deliver: deps.deliver,
            });
            return { ok: true, ...run };
        }
        const thread = deps.mind.topThread();
        if (thread === undefined) {
            return { ok: true, spoke: false, segments: [], reason: '手头没有活跃的念头或线索，没东西可看' };
        }
        const lastScene = pickLastScene(deps.recentMessages());
        const run = await runDebugWake({
            scene: buildNormalScene({
                thread,
                minutes: 0,
                now: Date.now(),
                recall: recall(thread),
                lastScene,
            }),
            thread: { id: thread.id, text: thread.text, why: thread.why, weight: thread.weight },
            wakeEntry: thread,
            ...(lastScene === undefined ? {} : { wakeAnchor: lastScene }),
            feed: deps.feed,
            append: deps.append,
            deliver: deps.deliver,
            markThreadSpoken: (id) => deps.mind.markSpokenById(id),
            remember: (entry) => deps.mind.rememberWake(entry),
        });
        return { ok: true, ...run };
    };
}
