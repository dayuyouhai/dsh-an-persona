import { localDay } from '../core/time.js';
import { buildImagineScene } from './wake_scene.js';
export const IMAGINE_DAILY_TARGET = 3;
export const IMAGINE_SPACING_MS = 3 * 60 * 60 * 1000;
export function imagineRhythm(entries, now) {
    const today = localDay(new Date(now).toISOString(), now);
    let todayCount = 0;
    let latest = -Infinity;
    let lastAt;
    for (const entry of entries) {
        if (entry.kind !== 'imagine')
            continue;
        const at = Date.parse(entry.lastAt);
        if (Number.isNaN(at))
            continue;
        if (localDay(entry.lastAt, now) === today)
            todayCount += 1;
        if (at > latest) {
            latest = at;
            lastAt = entry.lastAt;
        }
    }
    const due = todayCount < IMAGINE_DAILY_TARGET && (latest === -Infinity || now - latest >= IMAGINE_SPACING_MS);
    return { todayCount, ...(lastAt === undefined ? {} : { lastAt }), due };
}
export function imagineShotInput(seeds, allowMind) {
    const ids = [`thought:${seeds.a.id}`, ...(seeds.b === undefined ? [] : [`thought:${seeds.b.id}`])];
    const scene = buildImagineScene(seeds, 'think');
    return {
        text: '',
        trigger: 'timer',
        wake: true,
        ordinary: true,
        inner: true,
        deferCommit: true,
        wakeContext: scene,
        allowMind,
        factSources: ids.map((id, index) => ({ id, text: index === 0 ? seeds.a.text : (seeds.b?.text ?? '') })),
        factEvidence: scene,
        momentSources: ids,
        thinkOnly: 'imagine',
    };
}
