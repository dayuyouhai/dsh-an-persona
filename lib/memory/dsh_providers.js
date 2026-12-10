import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
const PROVIDER_KEYS = new Set(['displayName', 'apiKeyEnv', 'api', 'baseURL', 'models', 'input', 'compat', 'reasoningEfforts', 'enabled', 'timeoutMs']);
export function parseProviders(text) {
    const out = new Map();
    let providersIndent = -1;
    let current;
    let modelsIndent = -1;
    for (const raw of text.split(/\r?\n/u)) {
        const line = raw.trim();
        if (line === '' || line.startsWith('#'))
            continue;
        const indent = raw.length - raw.trimStart().length;
        if (/^providers:\s*$/u.test(line)) {
            providersIndent = indent;
            current = undefined;
            modelsIndent = -1;
            continue;
        }
        if (providersIndent < 0)
            continue;
        if (indent <= providersIndent) {
            providersIndent = -1;
            current = undefined;
            modelsIndent = -1;
            continue;
        }
        if (indent === providersIndent + 2) {
            const head = /^([A-Za-z0-9_.-]+):\s*$/u.exec(line);
            const headId = head?.[1];
            if (head !== null && headId !== undefined && headId !== '' && !PROVIDER_KEYS.has(headId)) {
                current = out.get(headId) ?? { id: headId, models: [] };
                out.set(headId, current);
                modelsIndent = -1;
                continue;
            }
        }
        if (current === undefined)
            continue;
        const field = /^([A-Za-z0-9_.-]+):\s*(.*)$/u.exec(line);
        if (field === null) {
            const item = /^-\s+id:\s*(.+)$/u.exec(line);
            const rawModel = item?.[1];
            if (item !== null && rawModel !== undefined && modelsIndent >= 0 && indent > modelsIndent) {
                const model = rawModel.replace(/^['"]|['"]$/gu, '').trim();
                if (model !== '' && !current.models.includes(model))
                    current.models.push(model);
            }
            continue;
        }
        const [, key, value] = field;
        if (key === 'models') {
            modelsIndent = indent;
            continue;
        }
        if (modelsIndent >= 0 && indent <= modelsIndent)
            modelsIndent = -1;
        if (key === 'displayName' && current.displayName === undefined)
            current.displayName = value;
        if (key === 'baseURL' && current.baseUrl === undefined && value !== '')
            current.baseUrl = value;
        if (key === 'apiKeyEnv' && current.apiKeyEnv === undefined && value !== '')
            current.apiKeyEnv = value;
    }
    return [...out.values()].filter((one) => one.models.length > 0 || one.baseUrl !== undefined);
}
export function readDshProviders(dshHome = join(homedir(), '.dsh')) {
    const dir = join(dshHome, 'profiles');
    if (!existsSync(dir))
        return [];
    const merged = new Map();
    for (const profile of readdirSync(dir, { withFileTypes: true })) {
        if (!profile.isDirectory())
            continue;
        const file = join(dir, profile.name, 'cordis.patch.yml');
        if (!existsSync(file))
            continue;
        let parsed = [];
        try {
            parsed = parseProviders(readFileSync(file, 'utf8'));
        }
        catch {
            continue;
        }
        for (const one of parsed) {
            const kept = merged.get(one.id);
            if (kept === undefined) {
                merged.set(one.id, one);
                continue;
            }
            kept.displayName ??= one.displayName;
            kept.baseUrl ??= one.baseUrl;
            kept.apiKeyEnv ??= one.apiKeyEnv;
            for (const model of one.models)
                if (!kept.models.includes(model))
                    kept.models.push(model);
        }
    }
    return [...merged.values()];
}
