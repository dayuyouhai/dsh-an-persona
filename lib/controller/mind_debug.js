import { runDebugWake } from './wake.js';
import { buildImagineScene, buildMomentScene } from './wake_scene.js';
export function setupMindDebug(deps) {
    return createMindDebug({
        mind: deps.mind,
        feed: (input) => deps.pipeline.feed(input),
        append: (role, text, why, src, source) => {
            const saved = deps.chat.append(role, text, why, undefined, src, source);
            return typeof saved === 'object' && saved !== null && 'id' in saved && typeof saved.id === 'string' ? saved.id : undefined;
        },
        deliver: (text) => deps.outbound.deliver(text),
    });
}
export function createMindDebug(deps) {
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
        const at = thread.firstAt;
        const page = {
            entries: [{
                    id: `thought:${thread.id}`,
                    source: 'thought',
                    label: '念头',
                    text: thread.text,
                    at,
                    pending: false,
                }],
            hasPending: false,
        };
        const run = await runDebugWake({
            scene: buildMomentScene({
                page,
                facts: { mood: [], board: [] },
                now: Date.now(),
                hasSpeak: true,
                hasThink: false,
            }),
            thread: { id: thread.id, text: thread.text, why: thread.why, weight: thread.weight },
            feed: deps.feed,
            append: deps.append,
            deliver: deps.deliver,
            markThreadSpoken: (id) => deps.mind.markSpokenById(id),
            remember: (entry) => deps.mind.rememberWake(entry),
        });
        return { ok: true, ...run };
    };
}
