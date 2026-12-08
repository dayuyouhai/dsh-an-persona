import { join } from 'node:path';
import { createJsonFile } from '../core/json_file.js';
import { LEGACY_SECTION_FILES, LEGACY_STATE_FILES, OBSOLETE_SETTINGS_FILES, SETTINGS_FILE, SETTINGS_VERSION, } from '../core/settings.js';
export function createSettingsStore(dataDir, onProblem, json = createJsonFile()) {
    const path = join(dataDir, SETTINGS_FILE);
    const report = (message) => { onProblem?.(message); };
    const readDoc = () => {
        if (!json.exists(path))
            return { version: SETTINGS_VERSION, sections: {} };
        const raw = json.read(path);
        if (raw === undefined || typeof raw !== 'object' ||
            raw.sections === undefined || typeof raw.sections !== 'object' || Array.isArray(raw.sections)) {
            report(`settings:corrupt:${path}`);
            return undefined;
        }
        return {
            version: typeof raw.version === 'number' ? raw.version : 0,
            sections: raw.sections,
        };
    };
    const migrate = () => {
        const legacy = LEGACY_SECTION_FILES.map(({ file, section }) => ({
            source: join(dataDir, file),
            section,
            file,
        })).filter(({ source }) => json.exists(source));
        const obsolete = OBSOLETE_SETTINGS_FILES.map((file) => ({ file, source: join(dataDir, file) }))
            .filter(({ source }) => json.exists(source));
        const stateLegacy = LEGACY_STATE_FILES.map(({ file, section }) => ({
            source: join(dataDir, file),
            section,
            file,
        })).filter(({ source }) => json.exists(source));
        if (legacy.length === 0 && obsolete.length === 0 && stateLegacy.length === 0)
            return;
        const doc = readDoc();
        if (doc === undefined) {
            report('settings:migrate-blocked:target-corrupt');
            return;
        }
        for (const { source, section, file } of legacy) {
            const raw = json.read(source);
            if (raw === undefined) {
                report(`settings:migrate-skip:${file}`);
                continue;
            }
            doc.sections[section] = raw;
        }
        for (const { source, section, file } of stateLegacy) {
            const raw = json.read(source);
            if (raw === undefined || typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
                report(`settings:migrate-skip:${file}`);
                continue;
            }
            const previous = doc.sections[section];
            doc.sections[section] = {
                ...(typeof previous === 'object' && previous !== null && !Array.isArray(previous) ? previous : {}),
                ...raw,
            };
        }
        try {
            json.writeAtomic(path, { version: SETTINGS_VERSION, sections: doc.sections });
        }
        catch (error) {
            report(`settings:migrate-write-failed:${error instanceof Error ? error.message : String(error)}`);
            return;
        }
        for (const { source, file } of [...legacy, ...stateLegacy, ...obsolete]) {
            if (!json.remove(source))
                report(`settings:migrate-remove-failed:${file}`);
        }
    };
    migrate();
    return {
        path,
        read(section) {
            return readDoc()?.sections[section];
        },
        save(section, value) {
            const doc = readDoc();
            if (doc === undefined)
                return { ok: false, error: 'settings-corrupt' };
            doc.sections[section] = value;
            try {
                json.writeAtomic(path, { version: SETTINGS_VERSION, sections: doc.sections });
                return { ok: true };
            }
            catch (error) {
                return { ok: false, error: error instanceof Error ? error.message : String(error) };
            }
        },
    };
}
