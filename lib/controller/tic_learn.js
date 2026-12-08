import { LEARN_ERROR, } from '../core/learn.js';
import {} from '../core/tic.js';
import { distillTic } from './tic_distill.js';
import { OWNER_SCOPE } from '../core/scope.js';
import { resolveMaterials } from './learn_runtime.js';
import { learnLocalFolder } from './learn_local.js';
const MAX_PENDING = 2;
const fail = (code, message) => ({ ok: false, code, message });
function focusOf(input) {
    const focus = input.focus?.trim();
    if (focus !== undefined && focus !== '')
        return focus;
    const search = input.search?.trim();
    return search === undefined || search === '' ? undefined : `我想认认「${search}」里那些人的口癖`;
}
function requestOfIntent(intent, files) {
    return {
        ...(intent.source === 'attachment'
            ? {}
            : intent.source === 'url'
                ? { url: intent.url }
                : { text: intent.text }),
        ...(files === undefined || files.length === 0 ? {} : { files }),
        target: 'tic',
        ...(intent.voice === undefined ? {} : { voice: intent.voice }),
        ...(intent.focus === undefined ? {} : { focus: intent.focus }),
    };
}
export function createTicLearning(deps) {
    let pending = 0;
    let lastError;
    const tell = (text) => {
        try {
            deps.note(text);
        }
        catch {
        }
    };
    const recordError = (code, message) => {
        lastError = { at: new Date().toISOString(), message: `${code}：${message}` };
        tell(`口头禅学习失败（${code}）：${message}`);
    };
    const existingTexts = () => {
        const preset = (deps.existing?.() ?? []).map((item) => item.trim()).filter((item) => item !== '');
        const learned = deps.tic.read().map((entry) => entry.text);
        return [...new Set([...preset, ...learned])];
    };
    const learnFromMaterial = async (material, voice, origin) => {
        const existing = existingTexts();
        const distilled = await distillTic(deps.infer, OWNER_SCOPE, material, voice, { existing }, deps.trace);
        if (distilled.kind === 'error') {
            recordError(distilled.code, distilled.message);
            return { ok: false, code: distilled.code, message: distilled.message };
        }
        if (distilled.kind === 'skip') {
            tell(`没学「${material.name}」的口头禅：${distilled.why}`);
            return { ok: true, entries: [], skipped: [] };
        }
        const entries = [];
        const skipped = [];
        let known = [...existing];
        for (const draft of distilled.drafts) {
            if (known.includes(draft.text)) {
                skipped.push({ text: draft.text, reason: 'already-exists' });
                continue;
            }
            const added = deps.tic.add({
                text: draft.text,
                when: draft.when,
                source: material.source,
                origin,
            });
            if (added.ok) {
                entries.push(added.entry);
                known.push(draft.text);
            }
            else if (added.error === 'duplicate') {
                skipped.push({ text: draft.text, reason: 'already-exists' });
            }
            else {
                recordError(LEARN_ERROR.storeUnavailable, `口头禅写不进库：${added.error}`);
                return { ok: false, code: LEARN_ERROR.storeUnavailable, message: `口头禅写不进库：${added.error}` };
            }
        }
        if (entries.length > 0) {
            tell(`学到口头禅：${entries.map((entry) => `「${entry.text}」`).join('、')}`);
        }
        else {
            tell(`没学到新的口头禅「${material.name}」${skipped.length > 0 ? '（都和已有的重复）' : ''}`);
        }
        return { ok: true, entries, skipped };
    };
    const learn = async (input) => {
        if (!deps.enabled()) {
            return fail(LEARN_ERROR.ticDisabled, '口头禅学习已关：不再学新的；已经学到的照常注入');
        }
        const focus = focusOf(input);
        const materials = await resolveMaterials(deps, {
            ...(input.text === undefined ? {} : { text: input.text }),
            ...(input.search === undefined ? {} : { search: input.search }),
            ...(input.url === undefined ? {} : { url: input.url }),
            ...(input.voice === undefined ? {} : { voice: input.voice }),
            ...(focus === undefined ? {} : { focus }),
            target: 'tic',
        });
        if ('error' in materials) {
            recordError(materials.error, materials.message);
            return fail(materials.error, materials.message);
        }
        const entries = [];
        const skipped = [];
        let failure;
        const sourceName = input.text === undefined ? undefined : input.sourceName?.trim();
        for (const material of materials) {
            const named = sourceName === undefined || sourceName === ''
                ? material
                : { ...material, source: { kind: 'local', name: sourceName } };
            const outcome = await learnFromMaterial(focus === undefined ? named : { ...named, focus }, input.voice, input.origin ?? 'user');
            if (outcome.ok) {
                entries.push(...outcome.entries);
                skipped.push(...outcome.skipped);
            }
            else {
                failure ??= { code: outcome.code, message: outcome.message };
            }
        }
        if (entries.length === 0 && failure !== undefined)
            return fail(failure.code, failure.message);
        return { ok: true, entries, skipped };
    };
    const learnFolder = async (path, voice, origin = 'user') => {
        if (!deps.enabled()) {
            return { ok: false, code: LEARN_ERROR.ticDisabled, message: '口头禅学习已关：不再学新的' };
        }
        const learned = [];
        const folder = await learnLocalFolder({
            knowledge: deps.knowledge,
            infer: deps.infer,
            ...(deps.ledger === undefined ? {} : { ledger: deps.ledger }),
            ...(deps.localPick === undefined ? {} : { localPick: deps.localPick }),
        }, path, voice === undefined ? undefined : `找「${voice}」说过的口头禅`, async (material, focus) => {
            const outcome = await learnFromMaterial(focus === undefined || focus.trim() === '' ? material : { ...material, focus }, voice, origin);
            if (!outcome.ok)
                return { ok: false, code: outcome.code, message: outcome.message };
            learned.push(...outcome.entries);
            return { ok: true, entries: [] };
        });
        if (!folder.ok)
            return folder;
        return {
            ok: true,
            entries: learned,
            scanned: folder.scanned,
            skipped: folder.skipped,
            selected: folder.selected,
        };
    };
    return {
        ...deps.tic,
        learn,
        learnFolder,
        queue({ intent, files }) {
            if (!deps.enabled()) {
                tell('口头禅学习已关：不再学新的');
                return;
            }
            if (pending >= MAX_PENDING) {
                tell('口头禅学习排队已满，这一条先不学');
                return;
            }
            pending++;
            void (async () => {
                try {
                    const materials = await resolveMaterials(deps, requestOfIntent(intent, files));
                    if ('error' in materials) {
                        recordError(materials.error, materials.message);
                        return;
                    }
                    for (const material of materials) {
                        await learnFromMaterial(material, intent.voice, 'self');
                    }
                }
                catch (error) {
                    recordError(LEARN_ERROR.storeUnavailable, error instanceof Error ? error.message : String(error));
                }
                finally {
                    pending--;
                }
            })();
        },
        status: () => ({ count: deps.tic.read().length, ...(lastError === undefined ? {} : { lastError }) }),
    };
}
