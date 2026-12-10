import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MODEL_RELEASES } from './model_files.js';
import { modelStateDir } from './model_paths.js';
export function guideVersion() {
    const vectorVersion = MODEL_RELEASES.vector.map((rel) => rel.version).join(',');
    return `${vectorVersion}+${MODEL_RELEASES.fact.version}`;
}
function guideFile() {
    return join(modelStateDir(), 'guide.json');
}
export function readGuide() {
    const version = guideVersion();
    let dismissedVersion = '';
    try {
        const parsed = JSON.parse(readFileSync(guideFile(), 'utf8'));
        if (typeof parsed.dismissedVersion === 'string')
            dismissedVersion = parsed.dismissedVersion;
    }
    catch {
    }
    return { version, dismissed: dismissedVersion === version };
}
export function dismissGuide() {
    const version = guideVersion();
    const target = guideFile();
    mkdirSync(modelStateDir(), { recursive: true });
    const tmp = `${target}.tmp`;
    writeFileSync(tmp, JSON.stringify({ dismissedVersion: version }), 'utf8');
    renameSync(tmp, target);
    return { version, dismissed: true };
}
