import { accessSync, constants, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { browseDataDir, clearDataDirOverride, dataDirLocationPath, dataDirSelection, isDataDirInside, normalizeDataDirInput, probeDataDir, sameDataDir, writeDataDirOverride, } from '../../config/data_dir.js';
import { defaultDataDir } from '../../config/paths.js';
export function createDataDirSettings(deps) {
    const view = () => {
        const configured = deps.configured.trim();
        const selection = dataDirSelection(deps.configured);
        const defaultDir = selection.defaultDir;
        const selected = resolveComparable(selection.dir);
        return {
            active: deps.active,
            defaultDir,
            selected,
            override: selection.override,
            source: selection.source,
            pending: !sameDataDir(selected, deps.active),
            locked: configured !== '',
            locationFile: dataDirLocationPath(),
            ...(deps.fallbackFrom === undefined ? {} : { fallbackFrom: deps.fallbackFrom }),
        };
    };
    const save = (patch) => {
        const body = typeof patch === 'object' && patch !== null ? patch : {};
        const current = view();
        if (current.locked)
            return { ok: false, error: 'config-locked', view: current };
        const raw = typeof body['dir'] === 'string' ? body['dir'] : '';
        const migrate = body['migrate'] === true;
        const confirmEmpty = body['confirmEmpty'] === true;
        const confirmOccupied = body['confirmOccupied'] === true;
        const overwrite = body['overwrite'] === true;
        const normalized = normalizeDataDirInput(raw);
        if (!normalized.ok)
            return { ok: false, error: normalized.code, view: current };
        if (normalized.dir === '') {
            if (current.override === '')
                return { ok: false, error: 'no-change', view: current };
            clearDataDirOverride();
            return { ok: true, view: view() };
        }
        const target = normalized.dir;
        const defaultDir = current.defaultDir;
        if (sameDataDir(target, defaultDir)) {
            if (current.override === '')
                return { ok: false, error: 'no-change', view: current };
            clearDataDirOverride();
            return { ok: true, view: view() };
        }
        if (sameDataDir(target, deps.active)) {
            if (current.override === '' || sameDataDir(current.override, target)) {
                return { ok: false, error: 'no-change', view: current };
            }
            writeDataDirOverride(target);
            return { ok: true, view: view() };
        }
        if (isDataDirInside(target, deps.active) || isDataDirInside(deps.active, target)) {
            return { ok: false, error: 'nested', view: current };
        }
        const probe = probeDataDir(target);
        if (probe.exists && !probe.isDirectory) {
            return { ok: false, error: 'not-directory', view: current, probe };
        }
        try {
            mkdirSync(target, { recursive: true });
            accessSync(target, constants.W_OK);
        }
        catch {
            return { ok: false, error: 'not-writable', view: current, probe };
        }
        const occupied = probe.hasDatabase || probe.hasAttachments || probe.hasSettings;
        if (occupied) {
            if (!confirmOccupied) {
                return { ok: false, error: 'target-occupied', conflict: true, view: current, probe };
            }
            if (!overwrite) {
                writeDataDirOverride(target);
                return { ok: true, view: view(), probe };
            }
            if (deps.relocate === undefined) {
                return { ok: false, error: 'copy-failed', view: current, probe };
            }
            let replaced;
            try {
                replaced = deps.relocate(target, { overwrite: true });
            }
            catch (error) {
                const message = error instanceof Error ? error.message : String(error);
                return {
                    ok: false,
                    error: message.startsWith('target-occupied') ? 'target-occupied' : 'copy-failed',
                    view: current,
                    probe,
                };
            }
            writeDataDirOverride(target);
            return { ok: true, view: view(), probe, migrated: replaced };
        }
        if (!migrate) {
            if (!confirmEmpty) {
                return { ok: false, error: 'empty-target', conflict: true, view: current, probe };
            }
            writeDataDirOverride(target);
            return { ok: true, view: view(), probe };
        }
        if (deps.relocate === undefined) {
            return { ok: false, error: 'copy-failed', view: current, probe };
        }
        let migrated;
        try {
            migrated = deps.relocate(target);
        }
        catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            return {
                ok: false,
                error: message.startsWith('target-occupied') ? 'target-occupied' : 'copy-failed',
                view: current,
                probe,
            };
        }
        writeDataDirOverride(target);
        return { ok: true, view: view(), probe, migrated };
    };
    const probe = (input) => {
        const normalized = input === null || input.trim() === ''
            ? { ok: true, dir: defaultDataDir() }
            : normalizeDataDirInput(input);
        return probeDataDir(normalized.ok ? normalized.dir : defaultDataDir());
    };
    return { view, save, browse: (input) => browseDataDir(input), probe };
}
function resolveComparable(value) {
    const normalized = normalizeDataDirInput(value);
    if (normalized.ok && normalized.dir !== '')
        return normalized.dir;
    return resolve(value);
}
