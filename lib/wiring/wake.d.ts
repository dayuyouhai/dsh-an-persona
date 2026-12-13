import type { PipelineDeps } from '../controller/pipeline_types.js';
import type { MomentBoardRow, MomentFacts } from '../controller/wake_scene.js';
export interface WakeFactGuard {
    ready: () => boolean;
    checkText: (rows: ReadonlyArray<{
        quote: string;
        claim: string;
    }>) => Promise<ReadonlyArray<{
        verdict: 'supported' | 'unsupported' | 'contradicted';
    }> | {
        error: string;
    }>;
}
export interface WakeChatEntry {
    role: string;
    text: string;
    at: string;
}
export interface WakeChat {
    recent: (limit: number) => WakeChatEntry[];
    hasUserAfter: (at: string) => boolean;
}
export interface WakePersona {
    disposition: () => {
        initiative: number;
        curiosity: number;
        warmth: number;
    };
    profile: () => {
        selections: {
            traits: string[];
        };
    };
}
export interface WakeWiringInput {
    chat: WakeChat;
    persona: WakePersona;
    board: () => ReadonlyArray<MomentBoardRow>;
    factGuard?: WakeFactGuard;
}
export interface WakeWiring {
    factGate?: PipelineDeps['factGate'];
    momentFacts: () => Pick<MomentFacts, 'lastEntry' | 'lastUser'> & {
        repliedSinceLastSpoke?: (lastSpokeAt: string) => boolean;
    };
    mood: () => string[];
    board: () => ReadonlyArray<MomentBoardRow>;
}
export declare function createWakeWiring(input: WakeWiringInput): WakeWiring;
