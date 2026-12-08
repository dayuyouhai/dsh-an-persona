import { coreFromCode, createPersonaStateStore } from './persona_state.js';
import { historyRows } from './persona_history.js';
import { initialProfile, normalizeProfile, profileIdentityLine } from './presets.js';
import { createProfileService } from './profile_service.js';
import { nextDisposition, readDisposition, writeDisposition } from './disposition.js';
export function createPersonaRuntime(deps) {
    const state = createPersonaStateStore(deps.db);
    let stateVersion = null;
    let core = coreFromCode();
    let peripheral = {};
    let profile = initialProfile();
    try {
        const initial = state.ensureInitial(deps.version, 'bootstrap');
        stateVersion = initial.version;
        core = initial.core;
        peripheral = { ...initial.peripheral };
        profile = normalizeProfile(initial.profile);
    }
    catch (error) {
        deps.note(`state:${error instanceof Error ? error.message : String(error)}`);
    }
    let disposition = readDisposition(deps.subjective.current());
    const profileService = createProfileService({
        version: deps.version,
        state,
        current: () => profile,
        onWritten: (written) => {
            stateVersion = written.version;
            profile = written.profile;
            deps.onWritten(written.version);
        },
    });
    const rollback = (version) => {
        const index = state.readIndex();
        const versions = state.listVersions();
        if (version === undefined) {
            return `当前 v${index?.current ?? '—'}；可用版本：${versions.length === 0 ? '无' : versions.join(', ')}`;
        }
        const restored = state.rollbackTo(version);
        if (restored === undefined) {
            return `没有版本 v${version}（可用：${versions.join(', ') || '无'}）`;
        }
        stateVersion = restored.version;
        core = coreFromCode();
        if (restored.core !== undefined)
            core = restored.core;
        peripheral = Object.fromEntries(Object.entries(restored.peripheral));
        profile = restored.profile;
        deps.onWritten(restored.version);
        const p = restored.peripheral;
        return `已回滚到 v${restored.version}：${profileIdentityLine(restored.profile)}；外围 主动 ${p.initiative.toFixed(2)} / 温暖 ${p.warmth.toFixed(2)} / 好奇 ${p.curiosity.toFixed(2)}`;
    };
    const applyDisposition = (score, basedOn) => {
        const next = nextDisposition(disposition, score);
        writeDisposition(deps.subjective, disposition, next, score.why, basedOn);
        disposition = { ...next, why: score.why, at: new Date().toISOString() };
    };
    const applyOwn = (input, basedOn) => {
        const text = input.text.trim();
        if (text === '')
            return false;
        const current = deps.subjective.current()['own'];
        if (current !== undefined && typeof current.value === 'string' && current.value.trim() === text) {
            return false;
        }
        deps.subjective.put({
            key: 'own',
            value: text,
            confidence: 0.7,
            basedOn,
        });
        return true;
    };
    const settleOwn = (reason) => {
        const current = deps.subjective.current()['own'];
        if (current === undefined)
            return false;
        if (typeof current.value === 'string' && current.value.trim() === '')
            return false;
        deps.subjective.put({ key: 'own', value: '', confidence: 0.5, basedOn: [] });
        return true;
    };
    const applyProfile = (next, reason, note) => {
        const written = state.writeProfile({ profile: next, reason, ...(note === undefined ? {} : { note }) }, deps.version);
        profile = written.profile;
        stateVersion = written.version;
        deps.onWritten(written.version);
        return written.version;
    };
    return {
        state,
        version: () => stateVersion,
        core: () => core,
        profile: () => profile,
        identity: () => ({
            name: profile.name,
            gender: profile.gender,
            age: profile.age,
            selections: {
                ...profile.selections,
                traits: [...profile.selections.traits],
                quirks: [...profile.selections.quirks],
                typing: { ...profile.selections.typing },
            },
            must: profile.must,
            forbid: profile.forbid,
        }),
        disposition: () => ({ ...disposition }),
        peripheral: () => ({
            initiative: disposition.initiative,
            warmth: disposition.warmth,
            curiosity: disposition.curiosity,
        }),
        applyDisposition,
        applyOwn,
        settleOwn,
        applyProfile,
        saveProfile: profileService.saveProfile,
        setField: profileService.setField,
        rollback,
        growthList: () => deps.growth.read(),
        removeGrowth: (text) => deps.growth.remove(text),
        rollbackGrowth: (version) => deps.growth.rollback(version),
        growthSnapshots: () => deps.growth.snapshots(),
        view: () => ({
            version: stateVersion,
            peripheral: { ...peripheral },
            disposition: { ...disposition },
            history: historyRows(state.readIndex()),
            growth: deps.growth.read(),
            observations: deps.observations?.() ?? [],
            growthSnapshots: deps.growth.snapshots(),
        }),
    };
}
