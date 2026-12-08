import type { SubpluginEntry, SubpluginState } from '../../core/subplugin.js';
import type { QrPollResult, QrStartResult } from './subplugin_qr.js';
export interface SubpluginEntryView extends SubpluginEntry {
    state: SubpluginState;
    reason?: string;
    qrLogin?: {
        kind: 'wechat' | 'qq';
        label: string;
    };
    accountFields: string[];
    requiredAccountFields: string[];
}
export type SubpluginMutationResult = {
    ok: true;
} | {
    ok: false;
    code: string;
};
export interface SubpluginsApi {
    view(): {
        entries: SubpluginEntryView[];
        max: number;
        mergeSeconds: number;
        mergeMax: number;
    };
    mergeSeconds(): number;
    setMergeSeconds(value: unknown): Promise<SubpluginMutationResult>;
    install(input: {
        filename: string;
        bytes: Uint8Array;
    }): Promise<SubpluginMutationResult>;
    toggle(id: unknown, enabled: unknown): Promise<SubpluginMutationResult>;
    configure(id: unknown, config: unknown): Promise<SubpluginMutationResult>;
    reset(id: unknown): Promise<SubpluginMutationResult>;
    clearAccount(id: unknown): Promise<SubpluginMutationResult>;
    qrStart(id: unknown): Promise<QrStartResult>;
    qrPoll(id: unknown, session: unknown): Promise<QrPollResult>;
    qrCancel(session: unknown): void;
    remove(id: unknown): Promise<SubpluginMutationResult>;
}
