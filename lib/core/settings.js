export const SETTINGS_FILE = 'persona-settings.json';
export const SETTINGS_VERSION = 1;
export const SETTINGS_SECTIONS = ['context', 'wake', 'life', 'diary', 'backup', 'debug', 'drift', 'tic', 'look', 'vision', 'model', 'subplugins', 'learn', 'weather', 'reject', 'reply', 'search', 'recall', 'panel', 'control', 'modules'];
export const LEGACY_SECTION_FILES = [
    { file: 'context-settings.json', section: 'context' },
    { file: 'wake-settings.json', section: 'wake' },
    { file: 'backup-settings.json', section: 'backup' },
    { file: 'debug-settings.json', section: 'debug' },
    { file: 'drift-settings.json', section: 'drift' },
];
export const LEGACY_STATE_FILES = [
    { file: 'backup-state.json', section: 'backup' },
];
export const OBSOLETE_SETTINGS_FILES = [
    'gating-settings.json',
    'search-settings.json',
    'inject-settings.json',
    'session-settings.json',
];
