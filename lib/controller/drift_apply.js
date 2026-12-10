import { createGrowthRuntime } from '../memory/growth.js';
import { MAX_OBSERVE_TEXT, driftReport, mergeObservation, observationViews, readDriftSettings, rejectObservation, takeObservation, } from '../memory/drift.js';
import { createDriftStore } from '../memory/drift_store.js';
export function createDriftRuntime(deps) {
    const db = deps.db;
    const store = createDriftStore(db);
    const growth = createGrowthRuntime(db);
    const drift = createObservationRuntime({
        store,
        settings: deps.settings,
        growth,
        persistent: db !== undefined,
        transact: db === undefined ? undefined : (work) => db.transact(work),
    });
    return { drift, growth };
}
export function observationPanel(drift) {
    return {
        keep: (text) => drift.keep(text),
        reject: (text) => drift.reject(text),
    };
}
function createObservationRuntime(deps) {
    const now = deps.now ?? (() => new Date());
    const run = (work) => {
        if (deps.transact === undefined) {
            work();
            return;
        }
        deps.transact(work);
    };
    return {
        observe(input, basedOn = []) {
            if (!deps.persistent)
                return 'observe:off';
            const settings = readDriftSettings(deps.settings);
            if (!settings.enabled)
                return 'observe:off';
            let note;
            run(() => {
                const current = deps.store.read();
                const merged = mergeObservation(current, { text: input.text, why: input.why, refs: basedOn }, now().toISOString());
                deps.store.write(merged.list);
                if (merged.added) {
                    note = `observe:new:${input.text.trim().slice(0, 12)}`;
                    return;
                }
                const existing = merged.list.find((item) => item.text === input.text.trim().slice(0, MAX_OBSERVE_TEXT) &&
                    item.status === 'observing');
                note = existing === undefined ? 'observe:skip' : `observe:seen:${existing.text.slice(0, 12)}`;
            });
            return note;
        },
        observing() {
            return observationViews(deps.store.read());
        },
        keep(text, by = 'owner') {
            const target = text.trim();
            if (target === '')
                return { ok: false, error: 'empty' };
            let result = { ok: false, error: 'not-found' };
            run(() => {
                if (deps.growth.read().length >= readDriftSettings(deps.settings).maxGrowth) {
                    result = { ok: false, error: 'full' };
                    return;
                }
                const current = deps.store.read();
                const taken = takeObservation(current, target);
                if (taken.observation === undefined) {
                    result = { ok: false, error: 'not-found' };
                    return;
                }
                const added = deps.growth.add({
                    text: taken.observation.text,
                    why: taken.observation.why,
                    firstAt: taken.observation.firstAt,
                    refs: taken.observation.refs,
                    by,
                });
                if (!added.ok) {
                    result = { ok: false, error: added.error };
                    return;
                }
                deps.store.write(taken.list);
                result = { ok: true };
            });
            return result;
        },
        reject(text) {
            const target = text.trim();
            if (target === '')
                return { ok: false, error: 'empty' };
            let result = { ok: false, error: 'not-found' };
            run(() => {
                const rejected = rejectObservation(deps.store.read(), target, now().toISOString());
                if (!rejected.rejected) {
                    result = { ok: false, error: 'not-found' };
                    return;
                }
                deps.store.write(rejected.list);
                result = { ok: true };
            });
            return result;
        },
        async check(input) {
            const beforeAt = input.lastAt();
            const before = new Set(deps.store
                .read()
                .filter((item) => item.status === 'observing')
                .map((item) => item.text));
            await input.maybeRun({ force: true });
            const after = deps.store.read();
            return driftReport({
                advanced: input.lastAt() !== beforeAt,
                enabled: readDriftSettings(deps.settings).enabled,
                observed: after.some((item) => item.status === 'observing' && !before.has(item.text)),
                observations: after,
            });
        },
    };
}
