import { type LifePlan, type LifePlanView } from './life_plan.js';
export declare const LIFE_STATE_VERSION = 1;
export declare const LIFE_SCENE_FRESH_MS: number;
export declare const LIFE_TIMED_RENDER_HORIZON_MS: number;
export declare const LIFE_MAX_CONTACTS = 3;
export type LifeSlot = 'scene' | 'activity' | 'contact';
export type LifePatchOp = 'set' | 'open' | 'confirm' | 'close';
export type LifeSource = 'user' | 'self' | 'world';
export type LifeDuration = 'moment' | 'contact' | 'scene';
export type LifeStatus = 'active' | 'stale' | 'expired' | 'closed';
export type LifePresence = 'together' | 'alone' | 'unknown';
export type LifeContactKind = 'hug' | 'lean' | 'hand' | 'lap' | 'custom';
export interface LifePatch {
    op: LifePatchOp;
    slot: LifeSlot;
    source: LifeSource;
    quote: string;
    ref?: string;
    kind?: LifeContactKind;
    text?: string;
    duration?: LifeDuration;
    presence?: LifePresence;
    confidence?: number;
}
export interface LifeScene {
    text: string;
    presence?: LifePresence;
    at: string;
    lastConfirmedAt: string;
    source: LifeSource;
    quote: string;
    confidence: number;
}
export interface LifeActivity {
    id: 'A1';
    text: string;
    duration: LifeDuration;
    startedAt: string;
    lastConfirmedAt: string;
    softUntil: string;
    hardUntil: string;
    closedAt?: string;
    source: LifeSource;
    quote: string;
    confidence: number;
}
export interface LifeContact {
    id: string;
    kind: LifeContactKind;
    text: string;
    duration: LifeDuration;
    startedAt: string;
    lastConfirmedAt: string;
    softUntil: string;
    hardUntil: string;
    closedAt?: string;
    source: LifeSource;
    quote: string;
    confidence: number;
}
export interface LifeFrame {
    version: typeof LIFE_STATE_VERSION;
    scene?: LifeScene;
    activity?: LifeActivity;
    contacts: LifeContact[];
    plans?: LifePlan[];
    updatedAt?: string;
}
export interface LifeStateItemView {
    id: string;
    kind: LifeSlot;
    text: string;
    status: LifeStatus;
    presence?: LifePresence;
    duration?: LifeDuration;
    startedAt?: string;
    lastConfirmedAt: string;
    softUntil?: string;
    hardUntil?: string;
    closedAt?: string;
    source: LifeSource;
    quote: string;
    ageMs: number;
}
export interface LifeStateView {
    scene?: LifeStateItemView;
    activity?: LifeStateItemView;
    contacts: LifeStateItemView[];
    plans: LifePlanView[];
    updatedAt?: string;
}
export declare const DURATION_POLICY: Record<LifeDuration, {
    softMs: number;
    hardMs: number;
}>;
export declare function compactLifeText(value: string): string;
export declare function textFromQuote(text: string | undefined, quote: string | undefined): boolean;
export declare function emptyLifeFrame(): LifeFrame;
export declare function normalizeLifeFrame(raw: unknown): LifeFrame | undefined;
export declare function sceneStatusAt(scene: LifeScene, nowMs: number): LifeStatus;
export declare function timedStatusAt(item: LifeActivity | LifeContact, nowMs: number): LifeStatus;
export declare function viewLifeState(frame: LifeFrame, nowMs: number): LifeStateView;
export declare function renderLifeState(frame: LifeFrame, nowMs: number): string[];
export declare function applyLifePatch(frame: LifeFrame, patch: LifePatch, atMs: number): {
    frame: LifeFrame;
    reason?: string;
};
export declare function lifePatchRefOf(frame: LifeFrame, slot: 'activity' | 'contact'): string[];
