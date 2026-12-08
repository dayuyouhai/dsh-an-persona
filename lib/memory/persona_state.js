import { initialProfile, normalizeProfile } from './presets.js';
import { DEFAULT_LAW, cloneLaw } from './law.js';
export const DEFAULT_CORE = {
    stance: '先听再答',
    law: cloneLaw(DEFAULT_LAW),
};
export const DEFAULT_PERIPHERAL = {
    initiative: 0.4,
    warmth: 0.6,
    curiosity: 0.5,
};
export const MAX_DELTA_PER_WEEK = 0.05;
function clamp01(value) {
    if (!Number.isFinite(value))
        return 0;
    return Math.min(1, Math.max(0, value));
}
const CURRENT_KEY = 'current_version';
function emptyStore(now) {
    let held;
    const seed = (packageVersion, reason) => ({
        version: 1,
        packageVersion,
        at: now().toISOString(),
        reason,
        core: coreFromCode(),
        peripheral: { ...DEFAULT_PERIPHERAL },
        profile: initialProfile(),
    });
    const patch = (input, packageVersion, next) => {
        const base = held ?? seed(packageVersion, input.reason);
        held = {
            ...base,
            ...next,
            version: base.version + 1,
            packageVersion,
            at: now().toISOString(),
            reason: input.reason,
            ...(input.note === undefined ? {} : { note: input.note }),
        };
        return held;
    };
    return {
        readIndex: () => held === undefined ? undefined : { current: held.version, entries: [toEntry(held)] },
        readCurrent: () => held,
        ensureInitial(packageVersion, reason) {
            held ??= seed(packageVersion, reason);
            return held;
        },
        writeState(input, packageVersion) {
            return patch(input, packageVersion, { peripheral: input.peripheral });
        },
        writeProfile(input, packageVersion) {
            return patch(input, packageVersion, { profile: input.profile });
        },
        rollbackTo(version) {
            return held !== undefined && held.version === version ? held : undefined;
        },
        listVersions: () => (held === undefined ? [] : [held.version]),
    };
}
export function createPersonaStateStore(handle, options = {}) {
    const now = options.now ?? (() => new Date());
    if (handle === undefined)
        return emptyStore(now);
    const conn = () => handle.db;
    const getMeta = (key) => {
        const row = conn().prepare('SELECT value FROM meta WHERE key = ?').get(key);
        const value = row?.['value'];
        return typeof value === 'string' ? value : undefined;
    };
    const setMeta = (key, value) => {
        conn().prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)').run(key, value);
    };
    const currentVersion = () => {
        const raw = getMeta(CURRENT_KEY);
        if (raw === undefined)
            return 0;
        const parsed = Number.parseInt(raw, 10);
        return Number.isFinite(parsed) ? parsed : 0;
    };
    const maxVersion = () => {
        const row = conn().prepare('SELECT max(version) AS v FROM versions').get();
        const value = row?.['v'];
        if (typeof value === 'number')
            return value;
        if (typeof value === 'bigint')
            return Number(value);
        return 0;
    };
    const readIndex = () => {
        const rows = conn()
            .prepare('SELECT version, package_version, at, reason, note FROM versions ORDER BY version ASC')
            .all();
        if (rows.length === 0)
            return undefined;
        const entries = rows.map((row) => {
            const version = row['version'];
            const note = row['note'];
            return {
                stateVersion: typeof version === 'number' ? version : Number(version ?? 0),
                packageVersion: typeof row['package_version'] === 'string' ? row['package_version'] : '',
                at: typeof row['at'] === 'string' ? row['at'] : '',
                reason: typeof row['reason'] === 'string' ? row['reason'] : '',
                ...(typeof note === 'string' && note !== '' ? { note } : {}),
            };
        });
        const pointer = currentVersion();
        const exists = entries.some((entry) => entry.stateVersion === pointer);
        const current = exists ? pointer : (entries[entries.length - 1]?.stateVersion ?? 0);
        return { current, entries };
    };
    const readVersion = (version) => {
        const row = conn().prepare('SELECT body FROM versions WHERE version = ?').get(version);
        const raw = row?.['body'];
        if (typeof raw !== 'string')
            return undefined;
        try {
            const snapshot = JSON.parse(raw);
            return {
                version,
                packageVersion: typeof snapshot.packageVersion === 'string' ? snapshot.packageVersion : '',
                at: typeof snapshot.at === 'string' ? snapshot.at : '',
                reason: typeof snapshot.reason === 'string' ? snapshot.reason : '',
                ...(typeof snapshot.note === 'string' && snapshot.note !== '' ? { note: snapshot.note } : {}),
                core: coreFromCode(),
                peripheral: normalizePeripheral(snapshot.peripheral),
                profile: normalizeProfile(snapshot.profile),
            };
        }
        catch {
            return undefined;
        }
    };
    const insertVersion = (state) => {
        conn().prepare(`INSERT INTO versions (version, package_version, at, reason, note, body)
       VALUES (?, ?, ?, ?, ?, ?)`).run(state.version, state.packageVersion, state.at, state.reason, state.note ?? null, JSON.stringify(persistedState(state)));
        setMeta(CURRENT_KEY, String(state.version));
    };
    const writeNext = (packageVersion, patch, build) => {
        const current = readVersion(currentVersion());
        const next = {
            version: maxVersion() + 1,
            packageVersion,
            at: now().toISOString(),
            reason: patch.reason,
            ...(patch.note === undefined ? {} : { note: patch.note }),
            ...build(current),
        };
        handle.transact(() => insertVersion(next));
        return next;
    };
    return {
        readIndex,
        readCurrent() {
            const version = currentVersion();
            if (version === 0)
                return undefined;
            return readVersion(version);
        },
        ensureInitial(packageVersion, reason) {
            const existing = readIndex();
            if (existing !== undefined) {
                const current = readVersion(existing.current);
                if (current !== undefined)
                    return current;
            }
            const state = {
                version: 1,
                packageVersion,
                at: now().toISOString(),
                reason,
                core: coreFromCode(),
                peripheral: { ...DEFAULT_PERIPHERAL },
                profile: initialProfile(),
            };
            handle.transact(() => insertVersion(state));
            return state;
        },
        writeState(patch, packageVersion) {
            const baseCore = coreFromCode();
            return writeNext(packageVersion, patch, (current) => ({
                core: baseCore,
                peripheral: enforceDelta(baseCore, patch.peripheral, current?.peripheral),
                profile: normalizeProfile(current?.profile),
            }));
        },
        writeProfile(patch, packageVersion) {
            return writeNext(packageVersion, patch, (current) => ({
                core: coreFromCode(),
                peripheral: normalizePeripheral(current?.peripheral),
                profile: normalizeProfile(patch.profile),
            }));
        },
        rollbackTo(version) {
            const snapshot = readVersion(version);
            if (snapshot === undefined)
                return undefined;
            handle.transact(() => setMeta(CURRENT_KEY, String(version)));
            return snapshot;
        },
        listVersions() {
            const rows = conn().prepare('SELECT version FROM versions ORDER BY version ASC').all();
            return rows
                .map((row) => {
                const value = row['version'];
                return typeof value === 'number' ? value : Number(value ?? 0);
            })
                .filter((value) => value > 0);
        },
    };
}
function toEntry(state) {
    return {
        stateVersion: state.version,
        packageVersion: state.packageVersion,
        at: state.at,
        reason: state.reason,
        ...(state.note === undefined ? {} : { note: state.note }),
    };
}
function persistedState(state) {
    return {
        version: state.version,
        packageVersion: state.packageVersion,
        at: state.at,
        reason: state.reason,
        ...(state.note === undefined ? {} : { note: state.note }),
        peripheral: state.peripheral,
        profile: state.profile,
    };
}
export function coreFromCode() {
    return { stance: DEFAULT_CORE.stance, law: cloneLaw(DEFAULT_LAW) };
}
function normalizePeripheral(input) {
    if (input === undefined)
        return { ...DEFAULT_PERIPHERAL };
    return {
        initiative: clamp01(input.initiative),
        warmth: clamp01(input.warmth),
        curiosity: clamp01(input.curiosity),
    };
}
function enforceDelta(_core, next, previous) {
    const wanted = normalizePeripheral(next);
    if (previous === undefined)
        return wanted;
    const limit = MAX_DELTA_PER_WEEK;
    const step = (target, base) => {
        const delta = target - base;
        if (Math.abs(delta) <= limit)
            return target;
        return clamp01(base + Math.sign(delta) * limit);
    };
    return {
        initiative: step(wanted.initiative, previous.initiative),
        warmth: step(wanted.warmth, previous.warmth),
        curiosity: step(wanted.curiosity, previous.curiosity),
    };
}
