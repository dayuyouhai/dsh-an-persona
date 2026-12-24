import type { MomentPage } from './moment_page.js';
import type { ImagineSeeds } from './imagine_rhythm.js';
import { type IslandBoard } from '../core/world.js';
export type MomentBoardState = 'inbox' | 'active' | 'waiting' | 'done';
export interface MomentBoardRow {
    state: MomentBoardState;
    ref: string;
    text: string;
    at?: string;
    nextReviewAt?: string;
}
export interface MomentFacts {
    lastTalkAt?: string;
    lastSpokeAt?: string;
    lastEntry?: {
        role: 'user' | 'persona';
        text: string;
        at: string;
    };
    lastUser?: {
        text: string;
        at: string;
    };
    repliedSinceLastSpoke?: boolean;
    mood: string[];
    board: MomentBoardRow[];
    seeds?: ImagineSeeds;
    island?: IslandBoard;
    planLines?: string[];
}
export interface MomentSceneInput {
    page: MomentPage;
    facts: MomentFacts;
    now: number;
    hasSpeak: boolean;
    hasThink: boolean;
    speakCoolingUntil?: number;
}
export interface IslandLinesOptions {
    hereLines?: readonly string[];
    mode?: 'wake' | 'chat';
    staleHint?: boolean;
    planLines?: readonly string[];
}
export declare function islandLines(island: IslandBoard, options?: IslandLinesOptions): string[];
export declare function buildMomentScene(input: MomentSceneInput): string[];
export declare function buildImagineScene(seeds: ImagineSeeds, mode: 'think' | 'show'): string[];
export declare function pickLastScene(messages: ReadonlyArray<{
    role: string;
    text: string;
    at?: string;
    src?: 'wake';
}>): {
    his?: string;
    mine?: string;
    at?: string;
} | undefined;
