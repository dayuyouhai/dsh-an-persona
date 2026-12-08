import { createDataDirSettings } from './ui/host/data_dir_settings.js';
export declare function createDataDirBundle(configured: string, note: (...messages: string[]) => void): {
    active: string;
    settings: ReturnType<typeof createDataDirSettings>;
};
