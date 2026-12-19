import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { dshHome } from './paths.js';
import { normalizeSearchMode } from '../core/search_mode.js';
import { LIFE_DEFAULTS, LIFE_NUMBER_LIMITS, resolveLifeSettings } from './life.js';
export { LIFE_DEFAULTS, LIFE_NUMBER_LIMITS, resolveLifeSettings };
import { asRecord, pickBoolean, pickClampedNumber, pickString } from './coerce.js';
export const SEARCH_DEFAULTS = {
    mode: 'hybrid',
};
export function resolveSearchSettings(_raw) {
    return { mode: normalizeSearchMode(_raw) };
}
export const DIARY_DEFAULTS = {
    enabled: true,
};
export function resolveDiarySettings(raw) {
    const record = asRecord(raw);
    return { enabled: pickBoolean(record['enabled'], DIARY_DEFAULTS.enabled) };
}
export const WAKE_NUMBER_LIMITS = {
    idleMinutes: { min: 5, max: 720 },
    speakCooldownMinutes: { min: 0, max: 1440 },
    maxRetries: { min: 0, max: 10 },
    remindGapMinutes: { min: 1, max: 120 },
    remindMaxTimes: { min: 1, max: 10 },
};
export const WAKE_DEFAULTS = {
    enabled: false,
    idleMinutes: 30,
    speakCooldownMinutes: 120,
    imagine: true,
    retry: true,
    maxRetries: 3,
    remindGapMinutes: 10,
    remindMaxTimes: 3,
};
export function resolveWakeSettings(raw) {
    const record = asRecord(raw);
    const limits = WAKE_NUMBER_LIMITS;
    const legacy = Object.prototype.hasOwnProperty.call(record, 'speak');
    const legacyEnabled = pickBoolean(record['enabled'], true);
    const oldImagine = pickBoolean(record['imagine'], WAKE_DEFAULTS.imagine);
    return {
        enabled: legacy
            ? legacyEnabled && pickBoolean(record['speak'], false)
            : pickBoolean(record['enabled'], WAKE_DEFAULTS.enabled),
        idleMinutes: pickClampedNumber(record['idleMinutes'], WAKE_DEFAULTS.idleMinutes, limits.idleMinutes.min, limits.idleMinutes.max),
        speakCooldownMinutes: Math.round(pickClampedNumber(record['speakCooldownMinutes'], WAKE_DEFAULTS.speakCooldownMinutes, limits.speakCooldownMinutes.min, limits.speakCooldownMinutes.max)),
        imagine: legacy ? legacyEnabled && oldImagine : oldImagine,
        retry: pickBoolean(record['retry'], WAKE_DEFAULTS.retry),
        maxRetries: Math.round(pickClampedNumber(record['maxRetries'], WAKE_DEFAULTS.maxRetries, limits.maxRetries.min, limits.maxRetries.max)),
        remindGapMinutes: Math.round(pickClampedNumber(record['remindGapMinutes'], WAKE_DEFAULTS.remindGapMinutes, limits.remindGapMinutes.min, limits.remindGapMinutes.max)),
        remindMaxTimes: Math.round(pickClampedNumber(record['remindMaxTimes'], WAKE_DEFAULTS.remindMaxTimes, limits.remindMaxTimes.min, limits.remindMaxTimes.max)),
    };
}
export const DEFAULTS = {
    persona: { active: true },
    wake: WAKE_DEFAULTS,
    life: LIFE_DEFAULTS,
    platform: { connected: false },
    debug: { traceLevel: 'basic', ringSize: 200, heartbeatMs: 5000 },
    search: SEARCH_DEFAULTS,
    dataDir: '',
};
function candidateRequires() {
    const list = [];
    const entry = process.argv[1];
    if (typeof entry === 'string' && entry !== '') {
        try {
            list.push(createRequire(entry));
        }
        catch {
        }
    }
    const profile = profileName();
    if (profile !== undefined) {
        try {
            list.push(createRequire(join(dshHome(), 'profiles', profile, 'package.json')));
        }
        catch {
        }
    }
    try {
        list.push(createRequire(import.meta.url));
    }
    catch {
    }
    return list;
}
function profileName() {
    const fromEnv = process.env['DSH_PROFILE'];
    if (typeof fromEnv === 'string' && fromEnv.trim() !== '')
        return fromEnv.trim();
    const argv = process.argv;
    const index = argv.indexOf('--profile');
    if (index >= 0) {
        const next = argv[index + 1];
        if (typeof next === 'string' && next.trim() !== '' && !next.startsWith('-'))
            return next.trim();
    }
    for (const arg of argv) {
        if (arg.startsWith('--profile=')) {
            const value = arg.slice('--profile='.length).trim();
            if (value !== '')
                return value;
        }
    }
    return undefined;
}
async function loadSchemaFactory() {
    for (const requireFrom of candidateRequires()) {
        try {
            const manifestPath = requireFrom.resolve('@deepseek-ai/schemastery/package.json');
            const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
            let entry;
            const self = typeof manifest.exports === 'object' && manifest.exports !== null
                ? manifest.exports['.']
                : undefined;
            const fromExports = typeof self === 'string'
                ? self
                : typeof self === 'object' && self !== null
                    ? (self['import'] ?? self['default'])
                    : undefined;
            if (typeof fromExports === 'string') {
                entry = resolve(dirname(manifestPath), fromExports);
            }
            else if (typeof manifest.main === 'string') {
                entry = resolve(dirname(manifestPath), manifest.main);
            }
            else {
                entry = requireFrom.resolve('@deepseek-ai/schemastery');
            }
            const mod = (await import(pathToFileURL(entry).href));
            const factory = (mod.default ?? mod);
            if (typeof factory?.object === 'function')
                return factory;
        }
        catch {
        }
    }
    return undefined;
}
const factory = await loadSchemaFactory();
const text = (defaultValue) => factory?.string().default(defaultValue);
const num = (defaultValue, min, max) => factory?.number().min(min).max(max).default(defaultValue);
const flag = (defaultValue) => factory?.boolean().default(defaultValue);
export const Config = factory === undefined
    ? undefined
    : factory.object({
        persona: factory.object({
            active: flag(DEFAULTS.persona.active),
        }),
        wake: factory.object({
            enabled: flag(DEFAULTS.wake.enabled),
            idleMinutes: num(DEFAULTS.wake.idleMinutes, WAKE_NUMBER_LIMITS.idleMinutes.min, WAKE_NUMBER_LIMITS.idleMinutes.max),
            speakCooldownMinutes: num(DEFAULTS.wake.speakCooldownMinutes, WAKE_NUMBER_LIMITS.speakCooldownMinutes.min, WAKE_NUMBER_LIMITS.speakCooldownMinutes.max),
            imagine: flag(DEFAULTS.wake.imagine),
            retry: flag(DEFAULTS.wake.retry),
            maxRetries: num(DEFAULTS.wake.maxRetries, WAKE_NUMBER_LIMITS.maxRetries.min, WAKE_NUMBER_LIMITS.maxRetries.max),
            remindGapMinutes: num(DEFAULTS.wake.remindGapMinutes, WAKE_NUMBER_LIMITS.remindGapMinutes.min, WAKE_NUMBER_LIMITS.remindGapMinutes.max),
            remindMaxTimes: num(DEFAULTS.wake.remindMaxTimes, WAKE_NUMBER_LIMITS.remindMaxTimes.min, WAKE_NUMBER_LIMITS.remindMaxTimes.max),
        }),
        life: factory.object({
            enabled: flag(DEFAULTS.life.enabled),
            thinkMinutes: num(DEFAULTS.life.thinkMinutes, LIFE_NUMBER_LIMITS.thinkMinutes.min, LIFE_NUMBER_LIMITS.thinkMinutes.max),
            maxSearchesPerDay: num(DEFAULTS.life.maxSearchesPerDay, LIFE_NUMBER_LIMITS.maxSearchesPerDay.min, LIFE_NUMBER_LIMITS.maxSearchesPerDay.max),
            maxKeepsPerDay: num(DEFAULTS.life.maxKeepsPerDay, LIFE_NUMBER_LIMITS.maxKeepsPerDay.min, LIFE_NUMBER_LIMITS.maxKeepsPerDay.max),
            quietEnabled: flag(DEFAULTS.life.quietEnabled),
            quietFrom: text(DEFAULTS.life.quietFrom),
            quietTo: text(DEFAULTS.life.quietTo),
            worldEnabled: flag(DEFAULTS.life.worldEnabled),
        }),
        debug: factory.object({
            traceLevel: text(DEFAULTS.debug.traceLevel),
            ringSize: num(DEFAULTS.debug.ringSize, 10, 5000),
            heartbeatMs: num(DEFAULTS.debug.heartbeatMs, 1000, 600_000),
        }),
        platform: factory.object({
            connected: flag(DEFAULTS.platform.connected),
        }),
        search: factory.object({
            mode: text(DEFAULTS.search.mode),
        }),
        dataDir: text(DEFAULTS.dataDir),
    });
export const schemaLoaded = factory !== undefined;
function pickTraceLevel(value, fallback) {
    return value === 'off' || value === 'basic' || value === 'full' ? value : fallback;
}
export function resolveConfig(raw) {
    const root = asRecord(raw);
    const persona = asRecord(root['persona']);
    const debug = asRecord(root['debug']);
    return {
        persona: {
            active: pickBoolean(persona['active'], DEFAULTS.persona.active),
        },
        wake: resolveWakeSettings(root['wake']),
        life: resolveLifeSettings(root['life']),
        platform: {
            connected: pickBoolean(asRecord(root['platform'])['connected'], DEFAULTS.platform.connected),
        },
        debug: {
            traceLevel: pickTraceLevel(debug['traceLevel'], DEFAULTS.debug.traceLevel),
            ringSize: pickClampedNumber(debug['ringSize'], DEFAULTS.debug.ringSize, 10, 5000),
            heartbeatMs: pickClampedNumber(debug['heartbeatMs'], DEFAULTS.debug.heartbeatMs, 1000, 600_000),
        },
        search: resolveSearchSettings(root['search']),
        dataDir: pickString(root['dataDir'], DEFAULTS.dataDir).trim(),
    };
}
